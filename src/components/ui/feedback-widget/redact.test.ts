import { describe, expect, it } from 'vitest'

import {
  REDACTED,
  formatConsoleArgs,
  isSensitiveParamName,
  redactAndTruncate,
  redactSecrets,
  redactUrl,
} from './redact'

describe('isSensitiveParamName', () => {
  it.each([
    'token',
    'access_token',
    'apiKey',
    'API_KEY',
    'client_secret',
    'code',
    'Password',
    'auth',
    'oauth_state',
    'X-Amz-Credential',
    'X-Amz-Signature',
    'sig',
    'signature',
    'session',
    'sessionId',
    'sid',
    'jwt',
    'pass',
    'pwd',
    'passwd',
    'cookie',
    'otp',
    'user[pwd]',
    'data[sid]',
    'user.pwd',
    'params.jwt',
    'userPwd',
    'xAmzSig',
    'sid[]',
    'user%5Bpwd%5D',
  ])('flags %s', (name) => {
    expect(isSensitiveParamName(name)).toBe(true)
  })

  it.each([
    'api_key',
    'x-api-key',
    'X-API-KEY',
    'XAPIKey',
    'authorization',
    'Proxy-Authorization',
    'auth_token',
    'refreshTokenValue',
    'accessTokenValue',
    'clientSecretValue',
    'x_csrf',
    'X-XSRF-TOKEN',
    'sessionid',
    'apikeys',
  ])('flags %s as a credential name part', (name) => {
    expect(isSensitiveParamName(name)).toBe(true)
  })

  it.each([
    'page',
    'q',
    'sort',
    'id',
    'week',
    'passenger',
    'design',
    'side',
    'sidebar',
    'signal',
    'author',
    'monkey',
    'keyboard',
    'authored_by',
  ])('keeps %s', (name) => {
    expect(isSensitiveParamName(name)).toBe(false)
  })
})

describe('redactUrl', () => {
  it('keeps only the path for an absolute URL, dropping origin and hash', () => {
    expect(redactUrl('https://api.example.com/v1/items#frag')).toBe('/v1/items')
  })

  it('resolves a relative URL against the base and drops the base origin', () => {
    expect(redactUrl('items?page=2', 'https://app.example.com/dash/')).toBe('/dash/items?page=2')
  })

  it('replaces sensitive query values with [redacted] and keeps the rest', () => {
    expect(redactUrl('/cb?code=abc123&state=xyz&Access_Token=t0k&page=1&my_api_key=k&pass=1')).toBe(
      `/cb?code=${REDACTED}&state=xyz&Access_Token=${REDACTED}&page=1&my_api_key=${REDACTED}&pass=${REDACTED}`,
    )
  })

  it('redacts S3, Azure SAS and session-style params', () => {
    const url =
      '/u?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIA%2F2026&X-Amz-Signature=ab12' +
      '&sig=abc%2Bxyz&session=s1&sid=s2&jwt=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc&pwd=h'
    expect(redactUrl(url)).toBe(
      `/u?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=${REDACTED}` +
        `&X-Amz-Signature=${REDACTED}&sig=${REDACTED}&session=${REDACTED}&sid=${REDACTED}` +
        `&jwt=${REDACTED}&pwd=${REDACTED}`,
    )
  })

  it('redacts secret-looking path segments but keeps ordinary ones', () => {
    const hex = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'
    expect(redactUrl(`/reset-password/${hex}/confirm`)).toBe(`/reset-password/${REDACTED}/confirm`)
    expect(redactUrl('/api/v1/notifications/preferences/weekly-digest-settings')).toBe(
      '/api/v1/notifications/preferences/weekly-digest-settings',
    )
  })

  it('redacts secret-looking values of otherwise harmless params', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln'
    expect(redactUrl(`/x?next=${jwt}&page=2&h=${'ab'.repeat(20)}`)).toBe(
      `/x?next=${REDACTED}&page=2&h=${REDACTED}`,
    )
  })

  it('redacts bracketed short-word params, cookie and otp', () => {
    expect(redactUrl('/x?user[pwd]=2&data[sid]=1&cookie=c&otp=123456&sidebar=open')).toBe(
      `/x?user%5Bpwd%5D=${REDACTED}&data%5Bsid%5D=${REDACTED}&cookie=${REDACTED}` +
        `&otp=${REDACTED}&sidebar=open`,
    )
  })

  it('redacts a sensitive param that repeats', () => {
    expect(redactUrl('/x?token=a&token=b')).toBe(`/x?token=${REDACTED}&token=${REDACTED}`)
  })

  it('percent-encodes kept values safely', () => {
    expect(redactUrl('/s?q=a b&x=<y>')).toBe('/s?q=a%20b&x=%3Cy%3E')
  })

  it('returns a placeholder for an unparseable URL instead of the raw string', () => {
    expect(redactUrl('http://[::1', 'not a base')).toBe('[unparseable url]')
  })

  it('keeps query names that merely contain auth or key', () => {
    expect(redactUrl('/p?monkey=4&keyboard=5&author=bo&apiKey=k&auth_token=t')).toBe(
      `/p?monkey=4&keyboard=5&author=bo&apiKey=${REDACTED}&auth_token=${REDACTED}`,
    )
  })

  it('cuts a long URL to 2,000 characters and says how much was dropped', () => {
    const url = `/p?q=${'w'.repeat(10_000)}`
    expect(redactUrl(url)).toBe(`/p?q=${'w'.repeat(1995)}… [truncated 8005 chars]`)
  })

  it('cuts a long percent-encoded result too, keeping it far under the server field limit', () => {
    const out = redactUrl(`/p?q=${'<'.repeat(3000)}`)
    expect(out.startsWith('/p?q=%3C%3C')).toBe(true)
    expect(out).toMatch(/… \[truncated \d+ chars\]$/)
    expect(out.length).toBeLessThan(2100)
  })

  it('reduces a data: URI to its MIME type and length', () => {
    const uri = `data:image/png;base64,${'A'.repeat(5000)}`
    expect(redactUrl(uri)).toBe(`data:image/png;… [${uri.length} chars]`)
    expect(redactUrl('DATA:,hello')).toBe('data:;… [11 chars]')
  })

  it('redacts a credential query value even when the raw cut lands inside it', () => {
    const url = `/p?token=${'S3CRET'.repeat(2000)}&page=2`
    // 8,000 raw characters are parsed; the rest (with `page`) is dropped and counted.
    expect(redactUrl(url)).toBe(`/p?token=${REDACTED}… [truncated ${url.length - 8000} chars]`)
  })
})

describe('redactSecrets', () => {
  it('scrubs Bearer tokens', () => {
    expect(redactSecrets('Authorization failed for Bearer abc.def-ghi_123')).toBe(
      `Authorization failed for Bearer ${REDACTED}`,
    )
  })

  it('scrubs credential header lines', () => {
    expect(redactSecrets('cookie: sid=1; other=2')).toBe(`cookie: ${REDACTED}`)
    expect(redactSecrets('Set-Cookie=abc')).toBe(`Set-Cookie: ${REDACTED}`)
    expect(redactSecrets('authorization: Basic Zm9vOmJhcg==')).toBe(`authorization: ${REDACTED}`)
  })

  it('scrubs GitHub tokens', () => {
    const classic = `ghp_${'a1B2'.repeat(9)}`
    const pat = `github_pat_${'11AB_cd'.repeat(6)}`
    const server = `ghs_${'Z9'.repeat(18)}`
    expect(redactSecrets(`t=${classic} p ${pat} s ${server}`)).toBe(
      `t=${REDACTED} p ${REDACTED} s ${REDACTED}`,
    )
  })

  it('scrubs JWTs', () => {
    expect(redactSecrets('jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl end')).toBe(
      `jwt ${REDACTED} end`,
    )
  })

  it('scrubs long hex strings', () => {
    expect(redactSecrets(`sha ${'deadbeef'.repeat(5)} done`)).toBe(`sha ${REDACTED} done`)
  })

  it('scrubs long mixed-case base64-looking strings', () => {
    expect(redactSecrets('key QWxhZGRpbjpvcGVuIHNlc2FtZQ1234567890abcXYZ== tail')).toBe(
      `key ${REDACTED} tail`,
    )
  })

  it('keeps long words that do not look random', () => {
    const path = '/api/v1/notifications/preferences/weekly-digest-settings'
    expect(redactSecrets(path)).toBe(path)
    expect(redactSecrets('supercalifragilisticexpialidocious_and_more_letters')).toBe(
      'supercalifragilisticexpialidocious_and_more_letters',
    )
  })

  it('scrubs sensitive query params embedded in text', () => {
    expect(redactSecrets('GET /cb?code=abc&page=2&apiKey=zz failed')).toBe(
      `GET /cb?code=${REDACTED}&page=2&apiKey=${REDACTED} failed`,
    )
  })

  it('scrubs sensitive JSON string fields but keeps error codes', () => {
    expect(
      redactSecrets('{"error":"bad","code":"E_AUTH","access_token":"abc","password": "pw"}'),
    ).toBe(`{"error":"bad","code":"E_AUTH","access_token":"${REDACTED}","password": "${REDACTED}"}`)
  })

  it('scrubs cookies logged as JSON, including array values', () => {
    expect(redactSecrets(JSON.stringify({ headers: { cookie: 'sid=abc; session=s3' } }))).toBe(
      `{"headers":{"cookie":"${REDACTED}"}}`,
    )
    expect(
      redactSecrets(JSON.stringify({ 'set-cookie': ['sessionid=xyz; HttpOnly', 'b=2'] })),
    ).toBe(`{"set-cookie":"${REDACTED}"}`)
    expect(redactSecrets('Cookie: sid=abc')).toBe(`Cookie: ${REDACTED}`)
  })

  it('scrubs credential-like JSON fields and S3/SAS params in text', () => {
    expect(redactSecrets('{"pwd":"a","jwt":"b","signature":"c","sid":"d","status":"ok"}')).toBe(
      `{"pwd":"${REDACTED}","jwt":"${REDACTED}","signature":"${REDACTED}","sid":"${REDACTED}","status":"ok"}`,
    )
    expect(redactSecrets('GET /f?sig=abc&X-Amz-Signature=dead&pwd=x&passenger=2')).toBe(
      `GET /f?sig=${REDACTED}&X-Amz-Signature=${REDACTED}&pwd=${REDACTED}&passenger=2`,
    )
  })

  it('matches JSON array values element by element, even with brackets inside strings', () => {
    expect(redactSecrets('{"set-cookie": ["a]=1","b=2"], "x": 1}')).toBe(
      `{"set-cookie": "${REDACTED}", "x": 1}`,
    )
    expect(redactSecrets('{"set-cookie": [ "a=1",\n "b=2" ], "ok": "y"}')).toBe(
      `{"set-cookie": "${REDACTED}", "ok": "y"}`,
    )
    expect(redactSecrets('{"cookie": [], "ok": "y"}')).toBe(`{"cookie": "${REDACTED}", "ok": "y"}`)
  })

  it('redacts credential JSON keys whatever the value type', () => {
    expect(
      redactSecrets(
        '{"password": 12345, "token": null, "secret": true, "apiKey": {"nested":"v"}, "n": 1}',
      ),
    ).toBe(
      `{"password": "${REDACTED}", "token": "${REDACTED}", "secret": "${REDACTED}", ` +
        `"apiKey": "${REDACTED}", "n": 1}`,
    )
  })

  it('redacts credential keys nested inside harmless ones and bracketed key names', () => {
    expect(redactSecrets('{"a":{"token":"z","b":2},"user.pwd":"p","data[sid]":"s"}')).toBe(
      `{"a":{"token":"${REDACTED}","b":2},"user.pwd":"${REDACTED}","data[sid]":"${REDACTED}"}`,
    )
  })

  it('leaves a credential key with no parseable value alone', () => {
    expect(redactSecrets('{"password": }')).toBe('{"password": }')
  })

  it('catches short credential words as bracket, dot and camelCase parts in text', () => {
    expect(
      redactSecrets('?user[pwd]=2&data[sid]=1&user.pwd=3&params.jwt=4&userPwd=6&xAmzSig=7&a=8'),
    ).toBe(
      `?user[pwd]=${REDACTED}&data[sid]=${REDACTED}&user.pwd=${REDACTED}&params.jwt=${REDACTED}` +
        `&userPwd=${REDACTED}&xAmzSig=${REDACTED}&a=8`,
    )
    expect(redactSecrets('?user%5Bpwd%5D=9&otp=123456&sidebar=open')).toBe(
      `?user%5Bpwd%5D=${REDACTED}&otp=${REDACTED}&sidebar=open`,
    )
  })

  it('scrubs credential names written as prose', () => {
    expect(redactSecrets('password: hunter2 done')).toBe(`password: ${REDACTED} done`)
    expect(redactSecrets('token = abc123, retrying')).toBe(`token = ${REDACTED}, retrying`)
    expect(redactSecrets('password is hunter2')).toBe(`password is ${REDACTED}`)
    expect(redactSecrets('invalid apikey abc123')).toBe(`invalid apikey ${REDACTED}`)
    expect(redactSecrets('sid: s1 client_secret: s2')).toBe(
      `sid: ${REDACTED} client_secret: ${REDACTED}`,
    )
    expect(redactSecrets("{'password': 'hunter2', 'user': 'bo'}")).toBe(
      `{'password': ${REDACTED}, 'user': 'bo'}`,
    )
    expect(redactSecrets("passwd='two words' next")).toBe(`passwd=${REDACTED} next`)
  })

  it('does not rescrub or mangle ordinary words', () => {
    expect(redactSecrets('the passenger side design and sidebar signal')).toBe(
      'the passenger side design and sidebar signal',
    )
    expect(redactSecrets('password: [redacted]')).toBe('password: [redacted]')
  })

  it('keeps what follows a cookie-style pair in free text', () => {
    expect(redactSecrets('SESSION=abc; Path=/')).toBe(`SESSION=${REDACTED}; Path=/`)
  })

  it('leaves ordinary text alone', () => {
    expect(redactSecrets('Failed to load week 2026-12-06: 500')).toBe(
      'Failed to load week 2026-12-06: 500',
    )
  })

  it('redacts a credential key whose value is an array of objects or of arrays', () => {
    expect(redactSecrets('{"tokens":[{"value":"S3CRETVALUE"}]}')).toBe(`{"tokens":"${REDACTED}"}`)
    expect(redactSecrets('{"apiKeys":[{"id":1,"value":"S3CRETVALUE"}],"n":2}')).toBe(
      `{"apiKeys":"${REDACTED}","n":2}`,
    )
    expect(redactSecrets('{"tokens":[["S3CRETVALUE"]]}')).toBe(`{"tokens":"${REDACTED}"}`)
  })

  it('redacts a credential key whose value nests objects two levels deep', () => {
    expect(redactSecrets('{"session":{"user":{"id":"S3CRETVALUE"}},"ok":1}')).toBe(
      `{"session":"${REDACTED}","ok":1}`,
    )
    expect(redactSecrets('{"credentials":{"aws":{"value":"S3CRETVALUE"}}}')).toBe(
      `{"credentials":"${REDACTED}"}`,
    )
  })

  it('finds credential keys at any depth under harmless ones', () => {
    expect(redactSecrets('{"a":{"b":[{"c":{"token":"S3CRETVALUE"}}]},"d":"e"}')).toBe(
      `{"a":{"b":[{"c":{"token":"${REDACTED}"}}]},"d":"e"}`,
    )
  })

  it('redacts JSON carried inside a JSON string, two levels down', () => {
    const inner = JSON.stringify({ token: 'S3CRETVALUE', page: 2 })
    expect(redactSecrets(JSON.stringify({ body: inner }))).toBe(
      JSON.stringify({ body: JSON.stringify({ token: REDACTED, page: 2 }) }),
    )
    const twice = JSON.stringify({ outer: JSON.stringify({ inner }) })
    expect(redactSecrets(twice)).toBe(
      JSON.stringify({
        outer: JSON.stringify({ inner: JSON.stringify({ token: REDACTED, page: 2 }) }),
      }),
    )
  })

  it('keeps a JSON string with escaped quotes but no credential unchanged', () => {
    const text = JSON.stringify({ message: 'He said "hi" twice', nested: '{"page":2}' })
    expect(redactSecrets(text)).toBe(text)
  })

  it('redacts the rest of an unterminated value after a credential key', () => {
    expect(redactSecrets('{"token": "S3CRETVALUE')).toBe(`{"token": "${REDACTED}"`)
    expect(redactSecrets('{"token": "S3CRETVALUE\nnext line')).toBe(
      `{"token": "${REDACTED}"\nnext line`,
    )
    expect(redactSecrets('{"tokens": [1, {"a": "S3CRETVALUE"')).toBe(`{"tokens": "${REDACTED}"`)
  })

  it('catches pass, sig, session, credential, auth and key in prose', () => {
    expect(redactSecrets('pass: S3CRETVALUE')).toBe(`pass: ${REDACTED}`)
    expect(redactSecrets('sig: S3CRETVALUE')).toBe(`sig: ${REDACTED}`)
    expect(redactSecrets('session: S3CRETVALUE')).toBe(`session: ${REDACTED}`)
    expect(redactSecrets('credential: S3CRETVALUE')).toBe(`credential: ${REDACTED}`)
    expect(redactSecrets('auth: S3CRETVALUE')).toBe(`auth: ${REDACTED}`)
    expect(redactSecrets('key: S3CRETVALUE')).toBe(`key: ${REDACTED}`)
    expect(redactSecrets('userSession: S3 x-auth: S4 keys: S5')).toBe(
      `userSession: ${REDACTED} x-auth: ${REDACTED} keys: ${REDACTED}`,
    )
  })

  it('does not redact words that merely contain a short credential word', () => {
    const text =
      'author: Jane monkey: banana keyboard: qwerty passenger: 2 design: x signal: go ' +
      'Warning: Each child in a list should have a unique "key" prop. unique key prop'
    expect(redactSecrets(text)).toBe(text)
  })

  it('keeps a JSON string whose escapes do not decode', () => {
    expect(redactSecrets('{"m":"bad \\x escape \\"q\\""}')).toBe('{"m":"bad \\x escape \\"q\\""}')
  })

  it('redacts a bracketed prose value whole and an open quoted one to the line end', () => {
    expect(redactSecrets("{'tokens': ['a', 'b'], 'n': 1}")).toBe(`{'tokens': ${REDACTED}, 'n': 1}`)
    expect(redactSecrets("password: 'hunter2\nnext")).toBe(`password: ${REDACTED}\nnext`)
    expect(redactSecrets('passwd="hunter2')).toBe(`passwd=${REDACTED}`)
  })

  it('leaves a credential word with no value after it alone', () => {
    expect(redactSecrets('token: , next')).toBe('token: , next')
  })

  it('caps very long input and says how much was left unscanned', () => {
    const text = `token: S3CRETVALUE ${'word '.repeat(300_000)}`
    const out = redactSecrets(text)
    expect(out.startsWith(`token: ${REDACTED} word`)).toBe(true)
    expect(out).toMatch(/… \[truncated \d+ chars\]$/)
    expect(out.length).toBeLessThan(text.length)
  })
})

describe('redactSecrets — JSON keys found by their local shape', () => {
  const S = 'S3CRETVALUE'

  it.each([
    [`Upload failed for 27" monitor.png {"cookie":"${S}"}`, `{"cookie":"${REDACTED}"}`],
    [`Got "ok response {"refreshTokenValue":"${S}"}`, `{"refreshTokenValue":"${REDACTED}"}`],
    [`He said "hi {"signature":"${S}"}`, `{"signature":"${REDACTED}"}`],
    [`He said "hi {"sessionCookie":["${S}"]}`, `{"sessionCookie":"${REDACTED}"}`],
    [`Error parsing "foo {"session":{"id":"${S}"}}`, `{"session":"${REDACTED}"}`],
  ])('finds the key after an unbalanced quote: %s', (input, tail) => {
    const out = redactSecrets(input)
    expect(out).not.toContain(S)
    expect(out.endsWith(tail)).toBe(true)
  })

  it('redacts token, secret and credential name parts, cookie, signature and csrf keys', () => {
    expect(
      redactSecrets(
        `{"accessTokenValue":"${S}","clientSecretValue":"${S}","x_csrf":"${S}",` +
          `"awsCredentialId":"${S}","cookie":"${S}","signature":"${S}","ok":"y"}`,
      ),
    ).toBe(
      `{"accessTokenValue":"${REDACTED}","clientSecretValue":"${REDACTED}",` +
        `"x_csrf":"${REDACTED}","awsCredentialId":"${REDACTED}","cookie":"${REDACTED}",` +
        `"signature":"${REDACTED}","ok":"y"}`,
    )
  })

  it('keeps keys that merely contain auth or key, and still redacts real ones', () => {
    const plain = '{"author":"Bob","monkey":"x","keyboard":"y"}'
    expect(redactSecrets(plain)).toBe(plain)
    expect(
      redactSecrets(
        `{"apiKey":"${S}","api_key":"${S}","x-api-key":"${S}","authorization":"${S}",` +
          `"auth_token":"${S}"}`,
      ),
    ).toBe(
      `{"apiKey":"${REDACTED}","api_key":"${REDACTED}","x-api-key":"${REDACTED}",` +
        `"authorization":"${REDACTED}","auth_token":"${REDACTED}"}`,
    )
  })

  it('accepts spaces and tabs around the colon', () => {
    expect(redactSecrets(`{"token" :\t"${S}"}`)).toBe(`{"token" :\t"${REDACTED}"}`)
  })

  it('does not treat a key with a backslash or a quote run inside a value as a key', () => {
    const text = '{"path":"C:\\\\","note":"say \\"token\\" twice","n":1}'
    expect(redactSecrets(text)).toBe(text)
  })

  it('redacts JSON nested many levels deep inside strings and keeps the rest exactly', () => {
    let text = JSON.stringify({ token: S, page: 2 })
    let expected = JSON.stringify({ token: REDACTED, page: 2 })
    for (let level = 0; level < 7; level += 1) {
      text = JSON.stringify({ wrap: text, n: level })
      expected = JSON.stringify({ wrap: expected, n: level })
    }
    expect(redactSecrets(text)).toBe(expected)
  })

  it('redacts nested JSON in an outer string that never closes', () => {
    expect(redactSecrets(`{"data":"{\\"token\\":\\"${S}\\",\\"pad\\":\\"xx`)).toBe(
      `{"data":"{\\"token\\":\\"${REDACTED}\\",\\"pad\\":\\"xx`,
    )
    expect(redactSecrets(`{"data":"{\\"token\\":\\"${S}`)).toBe(
      `{"data":"{\\"token\\":\\"${REDACTED}\\"`,
    )
  })

  it('redacts nested JSON in an outer string JSON.parse rejects, keeping the rest', () => {
    expect(redactSecrets(`{"data":"{\\"token\\":\\"${S}\\"}\\x"}`)).toBe(
      `{"data":"{\\"token\\":\\"${REDACTED}\\"}\\x"}`,
    )
    expect(redactSecrets(`{"data":"{\\"token\\":\\"${S}\\"}\t"}`)).toBe(
      `{"data":"{\\"token\\":\\"${REDACTED}\\"}\t"}`,
    )
  })

  it('redacts an escaped key-value pair standing alone in text', () => {
    expect(redactSecrets(`body: \\"token\\":\\"${S}\\"`)).toBe(
      `body: \\"token\\":\\"${REDACTED}\\"`,
    )
  })

  it('redacts nested object, array and scalar values and stops at the enclosing string', () => {
    const inner = JSON.stringify({ secret: { v: S, w: '}' }, tokens: [S, ']'], pwd: 123, ok: 1 })
    expect(redactSecrets(JSON.stringify({ body: inner }))).toBe(
      JSON.stringify({
        body: JSON.stringify({ secret: REDACTED, tokens: REDACTED, pwd: REDACTED, ok: 1 }),
      }),
    )
    // The nested object never closes: its value ends where the outer string does.
    expect(redactSecrets(`{"body":"{\\"secret\\":{\\"v\\":\\"${S}","n":1}`)).toBe(
      `{"body":"{\\"secret\\":\\"${REDACTED}\\"","n":1}`,
    )
    expect(redactSecrets(`{"body":"{\\"secret\\":\\"${S}","n":1}`)).toBe(
      `{"body":"{\\"secret\\":\\"${REDACTED}\\"","n":1}`,
    )
  })

  it('skips deeper escaped quotes inside a credential value', () => {
    expect(redactSecrets('{"token":"say \\"hi\\"","secret":[\\"x\\"],"n":1}')).toBe(
      `{"token":"${REDACTED}","secret":"${REDACTED}","n":1}`,
    )
  })

  it('leaves a nested credential key alone when its value is not at the same level', () => {
    const text = '{"body":"{\\"token\\":\\\\\\"x\\\\\\"}"}'
    expect(redactSecrets(text)).toBe(text)
  })
})

describe('redactSecrets — prose and HTML', () => {
  const S = 'S3CRETVALUE'

  it('redacts token, secret and credential name parts, cookie and signature in prose', () => {
    expect(redactSecrets(`clientSecretValue: ${S}`)).toBe(`clientSecretValue: ${REDACTED}`)
    expect(redactSecrets(`refreshTokenValue=${S}`)).toBe(`refreshTokenValue=${REDACTED}`)
    expect(redactSecrets(`x_csrf: ${S}`)).toBe(`x_csrf: ${REDACTED}`)
    expect(redactSecrets(`{ accessTokenValue: '${S}' }`)).toBe(`{ accessTokenValue: ${REDACTED} }`)
    expect(redactSecrets(`signature: ${S}`)).toBe(`signature: ${REDACTED}`)
    expect(redactSecrets(`the cookie ${S} expired`)).toBe(`the cookie ${REDACTED} expired`)
    expect(redactSecrets(`bad signature ${S}`)).toBe(`bad signature ${REDACTED}`)
  })

  it('redacts the value of a credential-named HTML input or meta tag', () => {
    expect(redactSecrets(`<input name="password" value="${S}">`)).toBe(
      `<input name="password" value="${REDACTED}">`,
    )
    expect(redactSecrets(`<input type="hidden" name='csrf_token' value='${S}' />`)).toBe(
      `<input type="hidden" name='csrf_token' value='${REDACTED}' />`,
    )
    expect(redactSecrets(`<meta name="api-key" content="${S}">`)).toBe(
      `<meta name="api-key" content="${REDACTED}">`,
    )
    expect(redactSecrets(`<input type="password" id="pw" value="${S}">`)).toBe(
      `<input type="password" id="pw" value="${REDACTED}">`,
    )
  })

  it('keeps the value of an ordinary HTML input', () => {
    const html = '<input name="email" value="bo@example.com">'
    expect(redactSecrets(html)).toBe(html)
  })

  it('does not read a quoted credential word followed by another word as name and value', () => {
    expect(redactSecrets('the "password" field is required')).toBe(
      'the "password" field is required',
    )
  })

  it('redacts a credential-named tag whose value contains >', () => {
    expect(redactSecrets(`<input name="password" value="a>b${S}">`)).toBe(
      `<input name="password" value="${REDACTED}">`,
    )
    expect(redactSecrets(`<input name="password" value='${S}>'>`)).toBe(
      `<input name="password" value='${REDACTED}'>`,
    )
  })

  it('redacts a credential-named tag logged inside a JSON string, keeping the JSON valid (#480)', () => {
    const tags = [
      [`<input name="password" value="${S}">`, `<input name="password" value="${REDACTED}">`],
      [
        `<input type="hidden" name="csrf_token" value="a\\b${S}" />`,
        `<input type="hidden" name="csrf_token" value="${REDACTED}" />`,
      ],
      [`<meta name="api-key" content="${S}">`, `<meta name="api-key" content="${REDACTED}">`],
      [
        `<input id="pw" type="password" value='${S}'>`,
        `<input id="pw" type="password" value='${REDACTED}'>`,
      ],
    ] as const
    for (const [tag, clean] of tags) {
      const once = redactSecrets(JSON.stringify({ html: tag }))
      expect(once).toBe(JSON.stringify({ html: clean }))
      expect(JSON.parse(once)).toEqual({ html: clean })
      const twice = redactSecrets(JSON.stringify({ body: JSON.stringify({ html: tag }) }))
      expect(twice).toBe(JSON.stringify({ body: JSON.stringify({ html: clean }) }))
      expect(JSON.parse(JSON.parse(twice).body)).toEqual({ html: clean })
    }
    const plain = JSON.stringify({ html: '<input name="email" value="bo@example.com">' })
    expect(redactSecrets(plain)).toBe(plain)
  })

  it('stops a value cut off inside a JSON string before that string’s own quote (#480)', () => {
    const open = '<input name="password" value="'
    const clean = `${open}${REDACTED}"`
    const once = redactSecrets(JSON.stringify({ a: `${open}${S}`, b: 'x' }))
    expect(once).toBe(JSON.stringify({ a: clean, b: 'x' }))
    expect(JSON.parse(once)).toEqual({ a: clean, b: 'x' })
    const twice = redactSecrets(
      JSON.stringify({ body: JSON.stringify({ a: `${open}${S}` }), b: 1 }),
    )
    expect(twice).toBe(JSON.stringify({ body: JSON.stringify({ a: clean }), b: 1 }))
    expect(JSON.parse(JSON.parse(twice).body)).toEqual({ a: clean })
    // A single-quoted value that never closes doesn't stop the tag's later values.
    expect(redactSecrets(`<input name="password" value='a content="${S}">`)).toContain(
      `content="${REDACTED}">`,
    )
    // A value ending in a backslash still closes at its own quote.
    const backslash = redactSecrets(JSON.stringify({ a: `${open}${S}\\">` }))
    expect(JSON.parse(backslash)).toEqual({ a: `${open}${REDACTED}">` })
  })
})

describe('redactSecrets — escaped quotes and rare shapes (#257)', () => {
  const S = 'S3CRETVALUE'
  const json = (msg: string): string => JSON.stringify({ msg })

  it('redacts a prose value in escaped quotes whole and keeps the JSON around it valid', () => {
    expect(redactSecrets(json(`login failed: password="${S}" retry`))).toBe(
      json(`login failed: password=${REDACTED} retry`),
    )
    expect(redactSecrets(json(`token: "${S}"`))).toBe(json(`token: ${REDACTED}`))
    expect(redactSecrets(JSON.stringify(json(`password="${S}"`)))).toBe(
      JSON.stringify(json(`password=${REDACTED}`)),
    )
  })

  it('stops a prose or query value before an escaped closing quote, keeping its backslash', () => {
    expect(redactSecrets(json('say "password: hunter2" now'))).toBe(
      json(`say "password: ${REDACTED}" now`),
    )
    const out = redactSecrets(json('fetch "/cb?code=abc" failed'))
    expect(out).toBe(json(`fetch "/cb?code=${REDACTED}" failed`))
    expect(JSON.parse(out)).toEqual({ msg: `fetch "/cb?code=${REDACTED}" failed` })
  })

  it('keeps backslashes that are not before a quote inside a value', () => {
    expect(redactSecrets('password: C:\\Users\\bo done')).toBe(`password: ${REDACTED} done`)
    expect(redactSecrets('code=abc\\def next')).toBe(`code=${REDACTED} next`)
    expect(redactSecrets(json('password=\\'))).toBe(json(`password=${REDACTED}`))
  })

  it('leaves an already redacted value in escaped quotes alone', () => {
    const text = json(`token: "${REDACTED}" and more`)
    expect(redactSecrets(text)).toBe(text)
  })

  it('finds a key with a line break or a long run of spaces before its colon', () => {
    expect(redactSecrets(`{"token"\n: "${S}"}`)).toBe(`{"token"\n: "${REDACTED}"}`)
    expect(redactSecrets(`{"token"\r\n\t:"${S}"}`)).toBe(`{"token"\r\n\t:"${REDACTED}"}`)
    const spaces = ' '.repeat(20)
    expect(redactSecrets(`{"token"${spaces}: "${S}"}`)).toBe(`{"token"${spaces}: "${REDACTED}"}`)
  })

  it('finds a nested key longer than 128 characters', () => {
    const key = `${'x'.repeat(130)}Token`
    expect(redactSecrets(JSON.stringify({ body: JSON.stringify({ [key]: S }) }))).toBe(
      JSON.stringify({ body: JSON.stringify({ [key]: REDACTED }) }),
    )
  })

  it('redacts a key that is itself a quoted word', () => {
    expect(redactSecrets(JSON.stringify({ '"token"': S, n: 1 }))).toBe(
      JSON.stringify({ '"token"': REDACTED, n: 1 }),
    )
    expect(redactSecrets(JSON.stringify({ body: JSON.stringify({ '"token"': S }) }))).toBe(
      JSON.stringify({ body: JSON.stringify({ '"token"': REDACTED }) }),
    )
    // A quote on one side only is no quoted key; the prose pass still takes the value.
    expect(redactSecrets(JSON.stringify({ '"token': S }))).not.toContain(S)
  })

  it('redacts URL-encoded JSON in free text and re-encodes it', () => {
    const encoded = encodeURIComponent(`{"token":"${S}","page":2}`)
    expect(redactSecrets(`state ${encoded} lost`)).toBe(
      `state ${encodeURIComponent(`{"token":"${REDACTED}","page":2}`)} lost`,
    )
    expect(redactSecrets(`/cb?state=${encoded}&x=1`)).toBe(
      `/cb?state=${encodeURIComponent(`{"token":"${REDACTED}","page":2}`)}&x=1`,
    )
  })

  it('keeps URL-encoded text with nothing to redact exactly as written', () => {
    const plain = 'q=%22hello%22 and %7b%22page%22%3a2%7d'
    expect(redactSecrets(plain)).toBe(plain)
    const undecodable = 'bad %22%E0%A4 run'
    expect(redactSecrets(undecodable)).toBe(undecodable)
  })

  it('reads + as a space in form-encoded JSON, so a multi-word value is redacted whole', () => {
    expect(redactSecrets('state=%7B%22password%22%3A%22my+pass+phrase%22%7D')).toBe(
      `state=${encodeURIComponent(`{"password":"${REDACTED}"}`)}`,
    )
    // A redacted form-encoded run keeps + for its remaining spaces.
    expect(redactSecrets('q=%7B%22note%22%3A%22a+b%22%2C%22token%22%3A%22S+T%22%7D&x=1')).toBe(
      `q=%7B%22note%22%3A%22a+b%22%2C%22token%22%3A%22${encodeURIComponent(REDACTED)}%22%7D&x=1`,
    )
    // Nothing to redact: kept exactly as written, + and %20 alike.
    const plain = 'q=%22hello+world%22 and %22a%20b%22+%22c%22'
    expect(redactSecrets(plain)).toBe(plain)
  })

  it('scans URL-encoded JSON right after a stray %', () => {
    expect(redactSecrets('a%%7B%22token%22%3A%22S%22%7D')).toBe(
      `a%${encodeURIComponent(`{"token":"${REDACTED}"}`)}`,
    )
    expect(redactSecrets('100% %22token%22%3A%22S%22')).toBe(
      `100% ${encodeURIComponent(`"token":"${REDACTED}"`)}`,
    )
  })

  it('redacts URL-encoded JSON in a run holding a byte that does not decode (#483)', () => {
    const clean = encodeURIComponent(`{"token":"${REDACTED}"}`)
    // A stray byte after the JSON, or inside its credential value.
    expect(redactSecrets('x=%7B%22token%22%3A%22S4%22%7D%FF')).toBe(`x=${clean}%FF`)
    expect(redactSecrets('x=%7B%22token%22%3A%22S%FF4%22%7D')).toBe(`x=${clean}`)
    // escape() writes latin-1 bytes (é as %E9): one in the value, one in a kept field.
    expect(redactSecrets('%7B%22token%22%3A%22S%E94%22%2C%22page%22%3A2%7D')).toBe(
      encodeURIComponent(`{"token":"${REDACTED}","page":2}`),
    )
    expect(redactSecrets('%7B%22token%22%3A%22S%22%2C%22name%22%3A%22Jos%E9%22%7D')).toBe(
      `${encodeURIComponent(`{"token":"${REDACTED}","name":"Jos`)}%E9%22%7D`,
    )
    // Form-encoded too: + is still a space.
    expect(redactSecrets('q=%7B%22password%22%3A%22my+pass%E9%22%7D')).toBe(
      `q=${encodeURIComponent(`{"password":"${REDACTED}"}`)}`,
    )
  })

  it('keeps every byte around redacted JSON as written, decodable or not (#483)', () => {
    const json = '%7B%22token%22%3A%22S%22%7D'
    const clean = encodeURIComponent(`{"token":"${REDACTED}"}`)
    const wellFormed = [
      '%C3%A9',
      '%DF%BF',
      '%E0%A0%80',
      '%E1%80%80',
      '%ED%9F%BF',
      '%EE%80%80',
      '%EF%BF%BF',
      '%F0%90%80%80',
      '%F1%80%80%80',
      '%F4%8F%BF%BF',
    ]
    const illFormed = [
      '%80',
      '%BF',
      '%C0%80',
      '%C1%BF',
      '%C3',
      '%C3%C3',
      '%E0%80%80',
      '%E0%A0',
      '%E1%80',
      '%ED%A0%80',
      '%E2%82',
      '%F0%80%80%80',
      '%F0%90%80',
      '%F4%90%80%80',
      '%F5%80%80%80',
      '%FF',
      '%C3%A9%A9',
      '%F0%9F%98%80%BF',
    ]
    for (const bytes of [...wellFormed, ...illFormed]) {
      expect(redactSecrets(`${json}${bytes}`), bytes).toBe(`${clean}${bytes}`)
      expect(redactSecrets(`${bytes}${json}`), bytes).toBe(`${bytes}${clean}`)
    }
    // Lower-case hex outside the redacted value stays lower-case, undecodable bytes included.
    expect(redactSecrets(`${json}%ff%c3%a9`)).toBe(`${clean}%ff%c3%a9`)
    // Nothing to redact: kept exactly as written.
    const kept = '%22page%22%3A2%ff%E0%A4'
    expect(redactSecrets(kept)).toBe(kept)
  })

  it('redacts encodeURI-shaped JSON, keeping the characters it left raw (#483)', () => {
    expect(redactSecrets('%7B%22token%22:%22S%22%7D')).toBe(encodeURI(`{"token":"${REDACTED}"}`))
    const json = `{"token":"ab/c+d=e?f&g#h$i;j@k","page":2,"q":"a:b"}`
    const clean = `{"token":"${REDACTED}","page":2,"q":"a:b"}`
    expect(redactSecrets(`state ${encodeURI(json)} lost`)).toBe(`state ${encodeURI(clean)} lost`)
    expect(redactSecrets(`/cb?state=${encodeURI(json)}&x=1`)).toBe(
      `/cb?state=${encodeURI(clean)}&x=1`,
    )
    // A credential value split by a raw character is redacted whole.
    expect(redactSecrets('%7B%22password%22:%22pa/ss=word%22%7D')).toBe(
      encodeURI(`{"password":"${REDACTED}"}`),
    )
  })

  it('redacts a credential holding an encoded delimiter beside an encoded quote whole (#483)', () => {
    const cases = [
      [
        'GET /cb?state=%7B%22page%22%3A2%7D&code=ab%26cd',
        'GET /cb?state=%7B%22page%22%3A2%7D&code=',
      ],
      [
        'GET /cb?state=%7B%22page%22%3A2%7D&api_key=ab%27cd',
        'GET /cb?state=%7B%22page%22%3A2%7D&api_key=',
      ],
      ['POST /x body=%7B%22a%22%3A1%7D&token=s3cr%23et', 'POST /x body=%7B%22a%22%3A1%7D&token='],
      ['GET /login?q=%22x%22&password=hun%26ter2', 'GET /login?q=%22x%22&password='],
      ['GET /login?q=%22x%22&password=ab%27cd', 'GET /login?q=%22x%22&password='],
      ['GET /login?q=%22x%22;password=hun%3Bter2', 'GET /login?q=%22x%22;password='],
    ] as const
    for (const [input, kept] of cases)
      expect(redactSecrets(input), input).toBe(`${kept}${REDACTED}`)
    expect(redactSecrets('GET /login?q=%22x%22&password=hun%23ter2#frag')).toBe(
      `GET /login?q=%22x%22&password=${REDACTED}#frag`,
    )
  })

  it('keeps every character outside a redacted span exactly as written (#483)', () => {
    // Encoded & and = inside a kept JSON value are no new query pair.
    expect(
      redactSecrets('GET /cb?state=%7B%22token%22%3A%22S%22%2C%22next%22%3A%22a%26b%3Dc%22%7D&x=1'),
    ).toBe(
      `GET /cb?state=%7B%22token%22%3A%22${encodeURIComponent(REDACTED)}%22%2C%22next%22%3A%22a%26b%3Dc%22%7D&x=1`,
    )
    // An encoded / in a path segment stays encoded.
    expect(redactSecrets('GET /files/a%2Fb/%22q%22?token=abc')).toBe(
      `GET /files/a%2Fb/%22q%22?token=${REDACTED}`,
    )
    // A run writing the same character raw in one place and encoded in another keeps both.
    expect(redactSecrets('%7B%22token%22:%22S%22,%22t%22%3A%221%3A2%2C3%22%7d')).toBe(
      `%7B%22token%22:%22${encodeURIComponent(REDACTED)}%22,%22t%22%3A%221%3A2%2C3%22%7d`,
    )
    // Form-encoded: + and %20 stay as written.
    expect(redactSecrets('q=%7B%22a%22%3A%22x+y%20z%22%2C%22token%22%3A%22S%22%7D')).toBe(
      `q=%7B%22a%22%3A%22x+y%20z%22%2C%22token%22%3A%22${encodeURIComponent(REDACTED)}%22%7D`,
    )
  })

  it('redacts an encoded pair right after a raw name= in the same run (#483)', () => {
    const encoded = encodeURIComponent(REDACTED)
    for (const name of ['code', 'device_code', 'code_verifier', 'passcode']) {
      // The run starts at `a`: decoded, `a=` must not take `code=SEKRIT1` as its value.
      expect(redactSecrets(`log a=${name}%3DSEKRIT1%22`), name).toBe(
        `log a=${name}%3D${encoded}%22`,
      )
      // A return URL carrying an OAuth callback query, nested under a raw `return_to=`.
      const state = '%26state%3D%7B%22n%22%3A1%7D'
      expect(
        redactSecrets(`GET /login?return_to=%2Foauth%2Fcallback%3F${name}%3DAbc123${state}`),
        name,
      ).toBe(`GET /login?return_to=%2Foauth%2Fcallback%3F${name}%3D${encoded}${state}`)
    }
  })

  it('scans at most 150,000 characters and counts the rest as truncated', () => {
    const out = redactSecrets('word '.repeat(40_000))
    expect(out.endsWith('word … [truncated 50000 chars]')).toBe(true)
  })
})

// One copy below is about this many characters once stringified twice.
const NESTED_COPY_LENGTH = 32

/** About `length` characters of JSON-in-a-string where every level holds a credential key. */
function nestedCredentials(length: number): string {
  const copies = Array.from({ length: Math.ceil(length / NESTED_COPY_LENGTH) }, () =>
    JSON.stringify({ a: JSON.stringify({ token: 'c' }) }),
  )
  return JSON.stringify(JSON.stringify(copies))
}

describe('redactSecrets — linear time', () => {
  // A wall-clock budget flakes on shared runners (main went red on 150 ms), so each shape is timed
  // at two sizes on the same machine instead: 8x the input costs ~8x when linear and ~64x when
  // quadratic (the old regexes took 19-40 s at 200,000 characters). The fastest of a few runs
  // drops GC pauses, and a large run under FLOOR_MS passes outright, below timer noise.
  const SMALL = 8000
  const LARGE = 64_000
  const MAX_GROWTH = 24
  const FLOOR_MS = 20
  const SAMPLES = 5

  /** Fastest of SAMPLES timed runs, after one warm-up. */
  function fastestMs(input: string): number {
    redactSecrets(input)
    let best = Number.POSITIVE_INFINITY
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      const started = performance.now()
      redactSecrets(input)
      best = Math.min(best, performance.now() - started)
    }
    return best
  }

  it.each<readonly [string, (n: number) => string]>([
    ['word chars', (n) => 'a'.repeat(n)],
    ['hex', (n) => `${'f'.repeat(n)}g`],
    ['base64', (n) => 'Ab1'.repeat(n / 3)],
    ['dotted names', (n) => 'a.'.repeat(n / 2)],
    ['bracketed names', (n) => '[a]'.repeat(n / 3)],
    ['kebab-case', (n) => 'a-'.repeat(n / 2)],
    ['credential kebab', (n) => 'tok-'.repeat(n / 4)],
    ['jwt-like kebab', (n) => 'eyJ-'.repeat(n / 4)],
    ['chained pairs', (n) => 'a=b.'.repeat(n / 4)],
    ['open array after a key', (n) => `{"token": [${'a'.repeat(n)}`],
    ['unclosed string after a key', (n) => `{"token": "${'a'.repeat(n)}`],
    ['spaces after a credential word', (n) => `password${' '.repeat(n)}`],
    ['credential prose', (n) => 'password '.repeat(n / 9)],
    ['quotes', (n) => '"'.repeat(n)],
    ['keys', (n) => '"a":'.repeat(n / 4)],
    ['escaped strings', (n) => `"${'\\"'.repeat(n / 2)}"`],
    ['backslash run', (n) => `${'\\'.repeat(n)}"`],
    ['backslash runs and quotes', (n) => '\\\\\\"'.repeat(n / 4)],
    ['escaped keys', (n) => '\\"a\\":'.repeat(n / 6)],
    ['escaped credential keys', (n) => '{\\"token\\":{'.repeat(n / 12)],
    ['stray quote then keys', (n) => `5" ${'"a":"b",'.repeat(n / 8)}`],
    ['long key-like strings', (n) => `"${'a'.repeat(n)}"`],
    ['long key-like strings, escaped', (n) => `\\"${'a'.repeat(n)}\\"`],
    ['quote-wrapped key-like strings', (n) => '"\\"a\\"" '.repeat(n / 8)],
    ['a key and line breaks', (n) => `"a"${'\n'.repeat(n)}`],
    ['keys and spaces', (n) => '"a" '.repeat(n / 4)],
    ['html tags', (n) => '<input name="password" value="'.repeat(n / 30)],
    ['open tag', (n) => `<a ${'name="x" '.repeat(n / 10)}`],
    ['tag with > in its values', (n) => `<a name="token" ${'value="x>" '.repeat(n / 12)}`],
    ['html tags in a JSON string', (n) => '<input name=\\"password\\" value=\\"'.repeat(n / 34)],
    [
      'escaped attribute quotes',
      (n) => `<a name=\\"token\\" ${'value=\\"x\\\\\\" '.repeat(n / 14)}`,
    ],
    ['backslash run after =', (n) => `<a name=\\"token\\" value=${'\\'.repeat(n)}`],
    ['escaped open tag', (n) => `<a ${'name=\\"x\\" '.repeat(n / 12)}`],
    ['escaped quoted prose values', (n) => 'token: \\"'.repeat(n / 9)],
    ['backslashes in a query value', (n) => `a=${'\\'.repeat(n)}"`],
    ['escaped quotes in a query value', (n) => 'a=b\\"'.repeat(n / 5)],
    ['url-encoded quotes', (n) => '%22a'.repeat(n / 4)],
    ['url-encoded quote runs', (n) => '%22 '.repeat(n / 4)],
    ['url-encoded credential JSON', (n) => '%7B%22token%22%3A%22c%22%7D'.repeat(n / 27)],
    ['form-encoded quote runs', (n) => '%22+'.repeat(n / 4)],
    ['form-encoded credential JSON', (n) => '%7B%22token%22%3A%22a+b%22%7D'.repeat(n / 29)],
    ['url-encoded quotes after stray %', (n) => 'a%%22'.repeat(n / 5)],
    ['stray % runs', (n) => '%'.repeat(n)],
    [
      'url-encoded JSON with an undecodable byte',
      (n) => '%7B%22token%22%3A%22c%22%7D%FF'.repeat(n / 30),
    ],
    ['escape() latin-1 credential JSON', (n) => '%7B%22token%22%3A%22%E9%22%7D'.repeat(n / 30)],
    ['undecodable bytes and quotes', (n) => '%22%FF'.repeat(n / 6)],
    ['truncated sequences and quotes', (n) => '%22%F0%90%80'.repeat(n / 12)],
    ['encodeURI credential JSON', (n) => '%7B%22token%22:%22c%22%7D'.repeat(n / 25)],
    ['encodeURI quote runs', (n) => '%22:'.repeat(n / 4)],
    ['raw and encoded reserved characters', (n) => '%22%3A:/%2F'.repeat(n / 11)],
    ['query pairs in one run', (n) => 'a=%22&'.repeat(n / 6)],
    ['credential pairs after an encoded quote', (n) => `%22${'code=a&'.repeat(n / 7)}`],
    ['encoded nested query pairs', (n) => `x=%22${'%3Fcode%3Da%26'.repeat(n / 14)}`],
    ['form-encoded pairs in one run', (n) => 'token=%22a+b%22&'.repeat(n / 16)],
    [
      'encoded delimiters in credentials beside quotes',
      (n) => 'q=%22x%22&password=hun%26ter2;code=a%27b%23c&'.repeat(n / 46),
    ],
    [
      'encoded delimiters in kept JSON',
      (n) => '%22token%22%3A%22a%22%2C%22n%22%3A%22a%26b%3Dc%2Fd%22,'.repeat(n / 51),
    ],
    ['one long redacted value', (n) => `%7B%22token%22%3A%22${'%26a'.repeat(n / 3)}`],
    [
      'long kept runs between redactions',
      (n) => `${'%26a'.repeat(n / 6)}%22token%22:%22S%22${'b'.repeat(n / 2)}`,
    ],
    ['nested JSON with credentials', nestedCredentials],
  ])('%s takes time linear in its length', (_label, make) => {
    const small = fastestMs(make(SMALL))
    const large = fastestMs(make(LARGE))
    expect(large, `${SMALL} chars: ${small} ms, ${LARGE} chars: ${large} ms`).toBeLessThan(
      Math.max(FLOOR_MS, MAX_GROWTH * small),
    )
  })
})

describe('redactAndTruncate', () => {
  it('returns short text unchanged', () => {
    expect(redactAndTruncate('abc', 5)).toBe('abc')
  })

  it('cuts long text and says how much was dropped', () => {
    expect(redactAndTruncate('abcdefgh', 3)).toBe('abc… [truncated 5 chars]')
  })

  it('redacts before it truncates', () => {
    expect(redactAndTruncate('password: hunter2 and more', 20)).toBe(
      `password: ${REDACTED}… [truncated 9 chars]`,
    )
  })

  it('redacts the whole text before it cuts, so a secret far past the limit never shows', () => {
    const hex = 'deadbeef'.repeat(5)
    const text = `{"token":"${'x'.repeat(100)}"} ${hex}`
    expect(redactAndTruncate(text, 30)).toBe(`{"token":"${REDACTED}"} [redact… [truncated 3 chars]`)
  })

  it('redacts a long stringified-JSON field whose credential sits past 4× the limit', () => {
    const S = 'S3CRETVALUE'
    const body = JSON.stringify({
      error: 'bad',
      detail: JSON.stringify({ token: S, trace: 'x'.repeat(9000) }),
    })
    const out = redactAndTruncate(body, 2000)
    expect(out).not.toContain(S)
    expect(out.startsWith(`{"error":"bad","detail":"{\\"token\\":\\"${REDACTED}\\"`)).toBe(true)
    expect(out).toMatch(/… \[truncated \d+ chars\]$/)
  })

  it('drops input past the redaction cap and counts it', () => {
    const text = `password: hunter2 ${'word '.repeat(300_000)}`
    // `hunter2` (7 chars) became `[redacted]` (10): the clean text is 3 chars longer.
    expect(redactAndTruncate(text, 23)).toBe(
      `password: ${REDACTED} wo… [truncated ${text.length + 3 - 23} chars]`,
    )
  })

  it('cuts at the limit even inside a word', () => {
    expect(redactAndTruncate('abcd efgh', 1)).toBe('a… [truncated 8 chars]')
    expect(redactAndTruncate('w'.repeat(1000), 5)).toBe('wwwww… [truncated 995 chars]')
  })
})

describe('formatConsoleArgs', () => {
  it('joins strings, numbers and nullish values with spaces', () => {
    expect(formatConsoleArgs(['a', 1, null, undefined, true])).toBe('a 1 null undefined true')
  })

  it('formats an Error with its stack when present', () => {
    const err = new Error('boom')
    err.stack = 'Error: boom\n    at x.ts:1'
    expect(formatConsoleArgs(['failed:', err])).toBe('failed: Error: boom\n    at x.ts:1')
  })

  it('formats an Error without a stack as name: message', () => {
    const err = new TypeError('bad')
    err.stack = undefined
    expect(formatConsoleArgs([err])).toBe('TypeError: bad')
  })

  it('JSON-encodes plain objects', () => {
    expect(formatConsoleArgs([{ a: 1 }])).toBe('{"a":1}')
  })

  it('falls back to String() for values JSON cannot encode', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(formatConsoleArgs([circular, () => 1, Symbol('s')])).toBe(
      '[object Object] () => 1 Symbol(s)',
    )
  })

  it('never throws on hostile values', () => {
    const badStack = new Error('m')
    Object.defineProperty(badStack, 'stack', {
      get() {
        throw new Error('stack getter')
      },
    })
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()
    const bare: Record<string, unknown> = Object.create(null) as Record<string, unknown>
    bare.self = bare
    const throwingJson = {
      toJSON() {
        throw new Error('toJSON')
      },
    }
    expect(formatConsoleArgs([badStack])).toBe('Error: m')
    expect(formatConsoleArgs([proxy])).toBe('[unprintable object]')
    expect(formatConsoleArgs([bare])).toBe('[unprintable object]')
    expect(formatConsoleArgs([{ n: BigInt(10) }, BigInt(7)])).toBe('[object Object] 7')
    expect(formatConsoleArgs([throwingJson])).toBe('[object Object]')
  })
})
