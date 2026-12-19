import { describe, expect, it } from 'vitest'

import {
  REDACTED,
  formatConsoleArgs,
  isSensitiveParamName,
  redactAndTruncate,
  redactPatterns,
  redactSecrets,
  redactUrl,
} from './redact'
import { redactSecrets as redactSecrets051 } from '../../../../tests/fixtures/redact-0.51.1'

// Generated-input tests run thousands of texts; under coverage on a shared runner they pass 5 s.
const GENERATED_TEST_TIMEOUT_MS = 60_000
// A hex run's tail after its first digit: `%30` + this is a 32-digit run.
const HEX_TAIL = '123456789abcdef0123456789abcdef'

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
})

describe('redactSecrets — HTML values that never close or sit in JSON (#487, #492)', () => {
  const S = 'S3CRETVALUE'

  /** Redacts `doc`, asserting the result still parses, and returns the parsed result. */
  function redactJsonDoc(doc: string): unknown {
    const clean = redactSecrets(doc)
    expect(clean).not.toContain(S)
    return JSON.parse(clean)
  }

  it('redacts an unclosed double- or single-quoted value in a credential-named tag', () => {
    expect(redactSecrets(`<input name="password" value="${S}`)).toBe(
      `<input name="password" value="${REDACTED}`,
    )
    expect(redactSecrets(`<input name="password" value='${S}`)).toBe(
      `<input name="password" value='${REDACTED}`,
    )
    expect(redactSecrets(`<meta name='api-key' content="${S}`)).toBe(
      `<meta name='api-key' content="${REDACTED}`,
    )
    expect(redactSecrets(`<meta name="api-key" content='${S} more`)).toBe(
      `<meta name="api-key" content='${REDACTED}`,
    )
  })

  it('stops an unclosed value at the line end and keeps the lines after it', () => {
    expect(redactSecrets(`<input name="password" value="${S}\nnext line`)).toBe(
      `<input name="password" value="${REDACTED}\nnext line`,
    )
    expect(redactSecrets(`<input name="password" value='${S}\r\nnext line`)).toBe(
      `<input name="password" value='${REDACTED}\r\nnext line`,
    )
  })

  it('stops an unclosed single-quoted value at the JSON string around the tag', () => {
    const doc = `{"html":"<input name='password' value='${S}","n":1}`
    expect(redactJsonDoc(doc)).toEqual({
      html: `<input name='password' value='${REDACTED}`,
      n: 1,
    })
  })

  it('stops an unclosed single-quoted value at an enclosing string a level deeper', () => {
    const inner = JSON.stringify({ html: `<input name='password' value='${S}`, n: 1 })
    const outer = redactJsonDoc(JSON.stringify({ log: inner })) as { readonly log: string }
    expect(JSON.parse(outer.log)).toEqual({
      html: `<input name='password' value='${REDACTED}`,
      n: 1,
    })
  })

  it('never reads a single-quoted value past the JSON string around the tag', () => {
    const doc = `{"html":"<input name='password' value='${S}","note":"it's"}`
    expect(redactJsonDoc(doc)).toEqual({
      html: `<input name='password' value='${REDACTED}`,
      note: "it's",
    })
  })

  it('keeps JSON valid when the string around a tag closes right after value= (#492)', () => {
    const docs = [
      `{"html":"<input name='password' value=","n":1}`,
      `{"html":"<meta name='api-key' content=","n":1}`,
      `{"html":"<input name='password' value=" , "n":1}`,
      `{"html":"<input name='password' value="}`,
      `{"html":"<input name='password' value=" }`,
      `["<input name='password' value=",["x"]]`,
      `"<input name='password' value="`,
      `"<input name='password' value='"`,
      `"<input name='password' value=' "`,
    ]
    for (const doc of docs) {
      expect(redactSecrets(doc), doc).toBe(doc)
      expect(redactSecrets(JSON.stringify({ log: doc })), doc).toBe(JSON.stringify({ log: doc }))
    }
    // A key holding the markup is a credential key to the JSON pass, which redacts its value.
    const key = "<input name='password' value="
    expect(redactJsonDoc(JSON.stringify({ [key]: S }))).toEqual({ [key]: REDACTED })
    const nested = redactJsonDoc(JSON.stringify({ log: JSON.stringify({ [key]: S }) }))
    expect(JSON.parse((nested as { readonly log: string }).log)).toEqual({ [key]: REDACTED })
  })

  it('redacts a double-quoted value that starts like JSON but holds more (#501)', () => {
    // A quote after `=` can only close a JSON string, and `,S3CRET` can't follow one in JSON, so
    // the value itself proves the tag sits in no JSON string.
    for (const start of [',', ':', '}', ']', ' ,']) {
      expect(redactSecrets(`<input name='password' value="${start}${S}">`), start).toBe(
        `<input name='password' value="${REDACTED}">`,
      )
    }
  })

  it('redacts values whole when another double-quoted attribute holds more than JSON (#501)', () => {
    for (const attr of ['class="field"', 'data-x="1"', 'class=" "', 'class=""', 'a="x\\"']) {
      expect(redactSecrets(`<input ${attr} name='password' value=",${S}">`), attr).toBe(
        `<input ${attr} name='password' value="${REDACTED}">`,
      )
      expect(redactSecrets(`<input name='password' ${attr} value='ab"${S}'>`), attr).toBe(
        `<input name='password' ${attr} value='${REDACTED}'>`,
      )
    }
    expect(redactSecrets(`<meta class = "x" name='api-key' content=":${S}"`)).toBe(
      `<meta class = "x" name='api-key' content="${REDACTED}"`,
    )
  })

  it('keeps JSON valid when every double-quoted attribute is a gap between JSON strings', () => {
    const docs = [
      `{"html":"<input name='password' value=","n":-1.5e3,"ok":true,"z":null}`,
      `["<i a=",1,"b=",[2],"c name='password' value='x"]`,
      `{"html":"<i a=" , "x":{"y":[]} , "p":"name='password' value='y"}`,
      `["<i a=",\n"name='password' value='y"]`,
    ]
    for (const doc of docs) {
      const clean = redactSecrets(doc)
      expect(() => JSON.parse(clean), clean).not.toThrow()
      expect(redactSecrets(JSON.stringify({ log: doc })), doc).toBe(
        JSON.stringify({ log: redactSecrets(doc) }),
      )
    }
    expect(redactSecrets(docs[1])).toBe(
      `["<i a=",1,"b=",[2],"c name='password' value='${REDACTED}"]`,
    )
  })

  it('redacts such a value whole when the credential name is in double quotes', () => {
    // Unescaped double quotes around the name would be JSON delimiters: no JSON string is around.
    for (const start of [',', ':', '}', ']', ' ,']) {
      expect(redactSecrets(`<input type="password" value="${start}${S}">`), start).toBe(
        `<input type="password" value="${REDACTED}">`,
      )
    }
  })

  it('redacts a single-quoted value only up to a double quote when the tag may be in JSON', () => {
    expect(redactSecrets(`<input name='password' value='${S}"tail'>`)).toBe(
      `<input name='password' value='${REDACTED}"tail'>`,
    )
  })

  it('redacts a single-quoted value whole when the credential name is in double quotes', () => {
    expect(redactSecrets(`<input type="password" value='ab"cd${S}'>`)).toBe(
      `<input type="password" value='${REDACTED}'>`,
    )
    expect(redactSecrets(`<input name="password" value='ab"cd${S}`)).toBe(
      `<input name="password" value='${REDACTED}`,
    )
  })

  it('still redacts a value attribute after one skipped as JSON in the same tag', () => {
    const doc = `{"html":"<input name='password' value=","more":"x value='${S}'"}`
    expect(redactJsonDoc(doc)).toEqual({
      html: "<input name='password' value=",
      more: `x value='${REDACTED}'`,
    })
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

  it('scans at most 150,000 characters and counts the rest as truncated', () => {
    const out = redactSecrets('word '.repeat(40_000))
    expect(out.endsWith('word … [truncated 50000 chars]')).toBe(true)
  })
})

describe('redactSecrets — prose in JSON strings keeps the JSON valid (#499)', () => {
  const S = 'S3CRETVALUE'
  const quoted = `"${REDACTED}"`

  it('keeps the prose reading of a JSON document when its output is still valid JSON', () => {
    // A single-quoted value read as prose runs on to its closing quote, across JSON strings.
    expect(redactSecrets(`{"secret '":"a","${S}'":1}`)).toBe(`{"secret ${REDACTED}":1}`)
    expect(redactSecrets(`{"a":"password: 'ab${S}","b":"x'"}`)).toBe(
      `{"a":"password: ${REDACTED}"}`,
    )
    expect(redactSecrets(`["token: [1,","${S}]"]`)).toBe(`["token: ${REDACTED}"]`)
    expect(redactSecrets(`{"a":"token: [${S}","b":"]"}`)).toBe(`{"a":"token: ${REDACTED}"}`)
  })

  it('hides every JSON string or scalar the prose reading hid when its output is invalid', () => {
    // The prose reading runs `'":"S…'` across the key's closing quote and breaks the document;
    // each string it touched is replaced whole, keys too, so the document stays valid.
    expect(redactSecrets(`{"secret '":"${S}'"}`)).toBe(`{${quoted}:${quoted}}`)
    const doc = `{"secretvalue='":":secretxapikey<name='password' <input tokensigname=\\"password\\" abc","${S}basid{":"]true}:=>' is "}`
    expect(redactSecrets(doc)).toBe(`{${quoted}:${quoted},${quoted}:${quoted}}`)
    // A scalar it touched goes too; tokens before and after what it touched stay.
    expect(redactSecrets(`{"n":1,"token: '":12345,"a":"'","b":2}`)).toBe(
      `{"n":1,${quoted}:${quoted},${quoted}:${quoted},"b":2}`,
    )
    // A credential word ending a JSON string: the quoted value runs into the next string.
    expect(redactSecrets(`{"a":"name='password' :","b":1}`)).toBe(`{"a":${quoted},${quoted}:1}`)
    expect(redactSecrets(`{"msg":"invalid token ","code":401}`)).toBe(
      `{"msg":${quoted},${quoted}:401}`,
    )
    // Over-redaction is accepted (owner ruling 2026-12-17): a name closing its container names the next value.
    expect(redactSecrets(`{"a":["token:"],"b":[1, "x"]}`)).toBe(
      `{"a":[${quoted}],${quoted}:[1, "${REDACTED}"]}`,
    )
    expect(redactSecrets('"password: "')).toBe(quoted)
    expect(redactSecrets(`{"my basid:":"${S}","n":1}`)).toBe(`{${quoted}:${quoted},"n":1}`)
    expect(redactSecrets('["password is ",12345]')).toBe(`[${quoted},${quoted}]`)
    // A single-quoted or bracketed value runs on past the closing quote of its JSON string.
    for (const open of ["'ab", '[', '{']) {
      expect(redactSecrets(`{"a":"token: ${open}${S}","b":"x"}`)).toBe(
        `{"a":${quoted},${quoted}:${quoted}}`,
      )
    }
  })

  it('redacts a credential JSON value whole where the prose reading broke the document', () => {
    expect(redactSecrets(`{"basid": ["${S}",{"a":"]"}],"n":1}`)).toBe(`{"basid": ${quoted},"n":1}`)
    expect(redactSecrets('{"xapikey":12345}')).toBe(`{"xapikey":${quoted}}`)
    expect(redactSecrets(`{"basid":"${S}","n":1}`)).toBe(`{"basid":${quoted},"n":1}`)
    expect(redactSecrets(`{"basid":"a\\"${S}"}`)).toBe(`{"basid":${quoted}}`)
    expect(redactSecrets(`["token:" , {"a":"${S}"}]`)).toBe(`[${quoted} , ${quoted}]`)
    expect(redactSecrets(`["token:",\n  [1, "${S}"]]`)).toBe(`[${quoted},\n  ${quoted}]`)
  })

  it('leaves what neither reading touches, and earlier redactions, as they are', () => {
    // A line break after the separator is a gap: a value on the next line is read (#596).
    expect(redactSecrets(`{"basid":\n "${S}"}`)).toBe(`{"basid":\n ${quoted}}`)
    expect(redactSecrets(`{"basid":\n "${S}","t":{"a":"token: ","b":1}}`)).toBe(
      `{"basid":\n ${quoted},"t":{"a":${quoted},${quoted}:1}}`,
    )
    expect(redactSecrets(JSON.stringify({ '"token': S }))).toBe(`{"\\"token":${quoted}}`)
    const done = `{"basid":${quoted}}`
    expect(redactSecrets(done)).toBe(done)
    // Not JSON: read exactly as main reads prose, so the quoted value is a bare `[redacted]`.
    expect(redactSecrets(`"basid": 'a b ${S}' end`)).toBe(`"basid": ${REDACTED} end`)
  })

  it('still reads quoted and bracketed prose values outside JSON as before', () => {
    expect(redactSecrets(`password: 'ab"cd ${S}' end`)).toBe(`password: ${REDACTED} end`)
    expect(redactSecrets(`password: 'ab", ${S}' end`)).toBe(`password: ${REDACTED} end`)
    expect(redactSecrets(`token: ["a","${S}"] end`)).toBe(`token: ${REDACTED} end`)
    expect(redactSecrets(`token: {"a": "", "b": "${S}"} end`)).toBe(`token: ${REDACTED} end`)
    expect(redactSecrets(`token: "${S}" end`)).toBe(`token: ${REDACTED} end`)
  })

  it(
    'keeps every generated valid JSON document valid, hiding every marker main hides',
    () => {
      // Fixed-seed documents built from credential words, markup and JSON punctuation, also nested
      // one level as a JSON string; raw backslashes and newlines become escapes, so a key ends in an
      // escaped backslash (#509) and a base64 run starts right after a `\n` escape (#514).
      // Main's markers: a leading `#` makes the text no JSON document, so its prose is read as main
      // reads it, and the later passes hide what main's hide (each oracle checked against main on
      // 200,000+ generated documents of a similar shape).
      const pieces = [
        "name='password' ",
        'value=',
        "'",
        '"',
        'abc',
        ' ',
        '\n',
        '\\',
        ',',
        ':',
        '}',
        '{',
        '[',
        ']',
        '=',
        ' is ',
        'token',
        'password',
        'basid',
        'xapikey',
        S,
        '1',
        'true',
      ]
      let seed = 499
      const rand = (n: number): number => {
        seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff
        return Math.floor((seed / 0x7fffffff) * n)
      }
      const piece = (): string =>
        Array.from({ length: 1 + rand(8) }, () => pieces[rand(pieces.length)]).join('')
      const value = (depth: number): unknown => {
        // The document itself is an array or object.
        const kind = depth === 0 ? 3 + rand(2) : rand(depth > 2 ? 3 : 5)
        if (kind === 0) return piece()
        if (kind === 1) return rand(100)
        if (kind === 2) return rand(2) === 0 ? null : true
        if (kind === 3) return [value(depth + 1), value(depth + 1)]
        return { [piece()]: value(depth + 1), [piece()]: value(depth + 1) }
      }
      const markers = (text: string): number => text.split(S).length - 1
      const broken: string[] = []
      const leaked: string[] = []
      const docs = new Set<string>()
      for (let doc = 0; doc < 5000; doc += 1) {
        const json = JSON.stringify(value(0))
        const text = rand(3) === 0 ? JSON.stringify({ log: json }) : json
        docs.add(text)
        const out = redactSecrets(text)
        try {
          JSON.parse(out)
        } catch {
          broken.push(text)
        }
        if (markers(out) > markers(redactSecrets(`#${text}`))) leaked.push(text)
      }
      expect(broken.slice(0, 3)).toEqual([])
      expect(leaked.slice(0, 3)).toEqual([])
      expect(docs.size).toBeGreaterThan(4800)
    },
    GENERATED_TEST_TIMEOUT_MS,
  )
})

describe('redactSecrets — a chained name and the JSON element after a credential word (#512, #513)', () => {
  const S = 'S3CRET'
  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }

  const chains = [
    'token: pwd = S3CRET',
    'token: pwd: S3CRET',
    'token = pwd: S3CRET',
    'token: password: S3CRET',
    'token: pwd is S3CRET',
  ]
  it.each(chains)('hides the value of a credential name that is itself a value: %j', (text) => {
    expect(redactSecrets(text)).not.toContain(S)
  })

  it.each(chains.map((text) => JSON.stringify({ log: text })))(
    'hides a chained value inside a JSON string, keeping it valid: %j',
    (text) => {
      const out = redactSecrets(text)
      expect(out).not.toContain(S)
      expect(parses(out)).toBe(true)
    },
  )

  // A value ending in a credential suffix is still hidden as a value, never kept as a name.
  it.each([
    'token: S3CRETxapikey is',
    'token: S3CRETxapikey is OTHER',
    'token: S3CRETxapikey: OTHER',
    'token: S3CRETpwd = OTHER',
    JSON.stringify({ log: 'token: S3CRETxapikey is OTHER' }),
  ])('never turns a value ending in a credential suffix into a name: %j', (text) => {
    expect(redactSecrets(text)).not.toContain(S)
  })

  it.each([
    '["token:", "S3CRET", 1]',
    '{"a":"token:","b":"S3CRET"}',
    '["token:", "x S3CRET", 1]',
    '["token:", "a b S3CRET"]',
    '{"a":"token: ","b":"x S3CRET"}',
    '{"log":["password=", "x S3CRET"],"n":1}',
  ])('hides the JSON element after a credential word ending a string: %j', (text) => {
    const out = redactSecrets(text)
    expect(out).not.toContain(S)
    expect(parses(out)).toBe(true)
  })
})

describe('redactSecrets — residual chained and nested shapes (#631 review)', () => {
  const S = 'S3CRET'
  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }
  /** Redacts `text`, asserting the secret is gone and a JSON document stays one. */
  const expectHidden = (text: string): void => {
    const out = redactSecrets(text)
    expect(out).not.toContain(S)
    if (parses(text)) expect(parses(out), out).toBe(true)
  }

  it.each([
    '["token: pwd:","S3CRET"]',
    '["token = pwd =","S3CRET"]',
    '["token: pwd =","S3CRET"]',
    '["token is pwd is","S3CRET"]',
    '["token: pwd is","S3CRET"]',
    '{"a":"token: pwd:","b":"S3CRET"}',
    '{"a":"token is pwd is","b":"S3CRET"}',
    '{"log":["token: pwd:","S3CRET"],"n":1}',
    '{"a":{"b":"token: pwd:"},"c":"S3CRET"}',
  ])('(a) hides the next JSON string after a chained name ending a string: %j', expectHidden)

  it.each([
    '{"a":"token:","b":["S3CRET"]}',
    '{"a":"token:","b":{"c":"S3CRET"}}',
    '{"a":"token:","b":[{"c":["S3CRET"]}]}',
    '["token is","S3CRET"]',
    '["token IS",["S3CRET"]]',
    '["token:",{"c":"S3CRET","d":5}]',
    '["password =",[1,"S3CRET",true]]',
    '{"token is":"S3CRET"}',
    '[["token:"],"S3CRET"]',
  ])('(b) hides a nested value after a credential word ending a string: %j', expectHidden)

  it.each([
    formatConsoleArgs(['payload', ['token:', 'x S3CRET']]),
    formatConsoleArgs(['payload', { a: 'token:', b: ['S3CRET'] }]),
    formatConsoleArgs(['[', { a: 'token: pwd:', b: 'S3CRET' }, ']']),
    formatConsoleArgs(['{ a', ['token is', 'S3CRET']]),
    'Error: bad request ["token:","x S3CRET"] at handler',
    '{"body":"{\\"token\\":\\"S3CRET\\"}"}',
    JSON.stringify({ body: JSON.stringify(['token:', 'x S3CRET']) }),
    JSON.stringify({ body: JSON.stringify({ a: 'token: pwd:', b: 'S3CRET' }) }),
    JSON.stringify({ body: JSON.stringify({ inner: JSON.stringify(['token is', 'S3CRET']) }) }),
    JSON.stringify({ body: `payload ${JSON.stringify(['token:', 'x S3CRET'])}` }),
  ])('(c) hides a secret in JSON inside a console line or a JSON string: %j', expectHidden)

  it.each([
    'msg=token%20is%20pwd%20is%20S3CRET',
    'msg=token+is+pwd+is+S3CRET',
    'msg=token%20IS%20pwd%20Is%20S3CRET',
    '/api?msg=token%20is%20S3CRET&n=1',
    'token IS pwd IS S3CRET',
    'token Is S3CRET',
    'the TOKEN iS S3CRET',
    'token: pwd Is S3CRET',
    JSON.stringify({ msg: 'msg=token%20is%20pwd%20is%20S3CRET' }),
    JSON.stringify({ msg: 'token IS pwd IS S3CRET' }),
  ])('(d) hides a value after a URL-encoded or any-case `is` chain: %j', expectHidden)

  // Each shape as a JSON value or a line of text, read through every wrapping a report carries it
  // in. A text shape written URL-encoded already skips the URL-encoded wrapping: that would be
  // text encoded twice, out of scope.
  const shapes: readonly (readonly [string, unknown])[] = [
    ['(a) chained colon', ['token: pwd:', S]],
    ['(a) chained equals', ['token = pwd =', S]],
    ['(a) chained is', ['token is pwd is', S]],
    ['(a) in an object value', { a: 'token: pwd:', b: S }],
    ['(b) array after a key', { a: 'token:', b: [S] }],
    ['(b) object after a key', { a: 'token:', b: { c: S } }],
    ['(b) is then a string', ['token is', S]],
    ['(c) prose element', ['token:', `x ${S}`]],
    ['(c) JSON in a JSON string', { body: JSON.stringify({ token: S }) }],
    ['(c) chain in a JSON string', { body: JSON.stringify(['token: pwd:', S]) }],
    ['(d) is chain', `token is pwd is ${S}`],
    ['(d) upper-case IS', `token IS pwd IS ${S}`],
    ['(d) mixed-case Is', `token Is pwd iS ${S}`],
    ['(d) URL-encoded chain', `msg=token%20is%20pwd%20is%20${S}`],
    ['(d) form-encoded chain', `msg=token+IS+pwd+Is+${S}`],
  ]
  const plain = (value: unknown): string =>
    typeof value === 'string' ? value : JSON.stringify(value)
  const wrappings: readonly (readonly [string, (value: unknown) => string])[] = [
    ['plain', plain],
    ['JSON string', (value) => JSON.stringify(plain(value))],
    ['JSON array', (value) => JSON.stringify(['log', value, 1])],
    ['nested object', (value) => JSON.stringify({ outer: { inner: value }, n: 1 })],
    ['JSON string value', (value) => JSON.stringify({ body: plain(value) })],
    ['console multi-arg', (value) => formatConsoleArgs(['payload', value, 'done'])],
    ['URL-encoded', (value) => `/api?q=${encodeURIComponent(plain(value))}&n=1`],
    ['form-encoded', (value) => `q=${encodeURIComponent(plain(value)).replace(/%20/g, '+')}&n=1`],
  ]
  const encodedText = (value: unknown): boolean => typeof value === 'string' && /%20|\+/.test(value)
  const table = shapes.flatMap(([shape, value]) =>
    wrappings
      .filter(([wrapping]) => !(encodedText(value) && wrapping.endsWith('encoded')))
      .map(([wrapping, wrap]) => [shape, wrapping, wrap(value)] as const),
  )

  it.each(table)('%s, %s: %j', (_shape, _wrapping, text) => {
    expectHidden(text)
  })

  it('keeps a JSON document valid and its unrelated values shown', () => {
    const out = redactSecrets('{"a":"token: pwd:","b":"S3CRET","c":"kept"}')
    expect(parses(out)).toBe(true)
    expect(out).toContain('"c":"kept"')
  })

  it('keeps the document valid when the value a name points at holds an empty string', () => {
    expectHidden('{"a":"token: pwd:","b":["", "S3CRET"]}')
  })

  it.each([
    formatConsoleArgs([['token: pwd:'], S]),
    formatConsoleArgs([{ msg: 'token is' }, { v: S }]),
    formatConsoleArgs([['token:'], ['x', S]]),
    formatConsoleArgs([['token:'], `[${S}]`]),
    JSON.stringify([JSON.stringify(['token: pwd:']), S]),
    JSON.stringify({ a: JSON.stringify({ m: 'token is' }), b: S }),
    JSON.stringify({ a: `log ${JSON.stringify(['token:'])}`, b: [S] }),
    JSON.stringify({ a: JSON.stringify('token: pwd:'), b: S }),
    JSON.stringify({ a: 'q=%5B%22token%3A%22%5D', b: S }),
    formatConsoleArgs(['note', { msg: 'token is' }, S, 'tail']),
  ])('(c) carries a name ending a document, argument or string to the next value: %j', expectHidden)

  const pad = 'z'.repeat(3000)
  const named = JSON.stringify({ a: 'token:', b: { c: S } })
  it.each([
    formatConsoleArgs([`{"a":{"b":{"c":{"d":[${pad}`, { a: 'token:', b: { c: S } }]),
    formatConsoleArgs([`{"a":{"b":{"c":{"d":[${pad}`, { a: 'token: pwd:', b: S }]),
    formatConsoleArgs([`{"a":{"b":{"c":{"d":[${pad}`, { body: JSON.stringify({ token: S }) }]),
    `[[[[[ ${pad} msg=token%20is%20pwd%20is%20${S}`,
    `[[[[[[[[[[ ${named}`,
    `${'['.repeat(400)} ${named}`,
    `${'['.repeat(1200)} ${named}`,
    `${'{'.repeat(1200)} ${pad} ${named}`,
    `[ "it\\"s ${pad} ${named}`,
    `he said "[" ${JSON.stringify({ a: 'token:', b: S })}`,
  ])('reads JSON after brackets that never close: %j', expectHidden)

  // A response body cut at the cap: its outer containers never close.
  const cut = (node: unknown): string =>
    JSON.stringify({
      data: { viewer: { repos: { edges: [{ node }, { node: { blob: 'y'.repeat(160_000) } }] } } },
    })
  it.each([
    cut({ a: 'token:', b: { c: S } }),
    cut({ a: 'token: pwd:', b: S }),
    cut({ body: JSON.stringify({ token: S }) }),
    cut({ msg: `msg=token%20is%20pwd%20is%20${S}` }),
  ])('reads the closed values of a body cut at the cap: %#', (text) => {
    expect(redactSecrets(text)).not.toContain(S)
  })

  it.each([
    'password IS \nS3CRET',
    'token Is pwd Is S3CRET',
    'token IS S3CRET',
    '{"a":"token IS S3CRET"}',
    'msg=token%20IS%20S3CRET',
  ])('reads `is` in any case beside the passes of 0.51.1, unchanged: %j', (text) => {
    expect(redactPatterns(text)).toBe(redactSecrets051(text))
  })

  it.each([
    ['password IS \nS3CRET', 'IS'],
    ['token Is pwd Is S3CRET', 'Is'],
  ])('still hides what 0.51.1 hides in %j', (text, word) => {
    expect(redactSecrets051(text)).not.toContain(word)
    expect(redactSecrets(text)).not.toContain(word)
  })
})

describe('redactSecrets — escapes stay valid JSON (#509, #514)', () => {
  const S = 'S3CRETVALUE'
  // Long, mixed-case, with digits: a base64 run that is redacted.
  const B64 = 'Ab1'.repeat(12)
  const HEX = '0123456789abcdef'.repeat(2)

  /** `value` as JSON, then nested `levels` times as a JSON string under `log`. */
  const nest = (value: unknown, levels: number): string => {
    let text = JSON.stringify(value)
    for (let level = 0; level < levels; level += 1) text = JSON.stringify({ log: text })
    return text
  }

  it.each([0, 1, 2])(
    'redacts a key ending in escaped backslashes to valid JSON at level %i',
    (n) => {
      for (const name of ['password\\', 'password\\\\']) {
        expect(redactSecrets(nest({ [name]: S, n: 1 }, n))).toBe(
          nest({ [name]: REDACTED, n: 1 }, n),
        )
        expect(redactSecrets(nest({ [name]: { a: [S] } }, n))).toBe(nest({ [name]: REDACTED }, n))
      }
    },
  )

  // A hex run needs a word boundary before it, so only the `\b` and `\f` escapes start one.
  it.each([
    ['\n', B64],
    ['\t', B64],
    ['\r', B64],
    ['\b', B64],
    ['\f', B64],
    ['\b', HEX],
    ['\f', HEX],
  ])('keeps the %j escape a redacted run %s starts right after', (escape, run) => {
    expect(redactSecrets(JSON.stringify({ x: `${escape}${run}`, n: 1 }))).toBe(
      JSON.stringify({ x: `${escape}${REDACTED}`, n: 1 }),
    )
    // An escaped backslash before it is kept as written too.
    expect(redactSecrets(JSON.stringify([`a\\${escape}${run}`]))).toBe(
      JSON.stringify([`a\\${escape}${REDACTED}`]),
    )
  })

  // Outside JSON a backslash is literal, so the letter after it starts the token and goes with it.
  it.each([
    ['n', B64],
    ['t', B64],
    ['r', B64],
    ['b', B64],
    ['f', B64],
    ['b', HEX],
    ['f', HEX],
  ])('hides the %s a run %s starts with after a backslash outside JSON', (letter, run) => {
    expect(redactSecrets(`C:\\keys\\${letter}${run} end`)).toBe(`C:\\keys${REDACTED} end`)
    expect(redactSecrets(`log \\\\\\${letter}${run}`)).toBe(`log ${REDACTED}`)
    // Not JSON as a whole, even though it holds a JSON-looking string.
    expect(redactSecrets(`["\\${letter}${run}"] tail`)).toBe(`["${REDACTED}"] tail`)
  })

  // Earlier passes (a JSON field, prose, a query pair, the hex pass) can turn text that was not
  // JSON into JSON before a run is redacted; the letter is still the start of the token.
  it.each([
    [`{"password":"\\q","x":"\\n${B64}"}`, `{"password":"${REDACTED}","x":"${REDACTED}"}`],
    [`{"token":nope,"x":"\\t${B64}"}`, `{"token":"${REDACTED}","x":"${REDACTED}"}`],
    [`{"x":"password: \\q","y":"\\r${B64}"}`, `{"x":"password: ${REDACTED}","y":"${REDACTED}"}`],
    [`["\\f${B64}", "token=\\q"]`, `["${REDACTED}", "token=${REDACTED}"]`],
    [`["\\a${HEX}", "\\n${B64}"]`, `["${REDACTED}", "${REDACTED}"]`],
  ])('hides the escape letter in %j, which only earlier passes make JSON', (text, clean) => {
    expect(() => JSON.parse(text) as unknown).toThrow()
    expect(redactSecrets(text)).toBe(clean)
  })

  it('keeps the document valid where the backslashes before a run are no escape of its own', () => {
    // An escape a level down, a literal backslash, or a `\u` escape whose digits join the run:
    // the backslashes go with the run, so no level is left with a dangling escape.
    for (const n of [1, 2]) {
      expect(redactSecrets(nest([`\n${B64}`, `\f${HEX}`], n))).toBe(nest([REDACTED, REDACTED], n))
    }
    expect(redactSecrets(JSON.stringify([`a\\${B64}`, `b\\\\${HEX}`]))).toBe(
      JSON.stringify([`a${REDACTED}`, `b${REDACTED}`]),
    )
    expect(redactSecrets(`["\\u00e9${B64}"]`)).toBe(JSON.stringify([REDACTED]))
    // The issue's document.
    expect(redactSecrets('{"x\\n1passwordabcbasidpasswordS3CRETxapikey>,":1}')).toBe(
      `{"x\\n${REDACTED}>,":1}`,
    )
  })

  it('still redacts a run after backslashes outside JSON, and leaves short runs alone', () => {
    expect(redactSecrets(`C:\\Users\\${B64} end`)).toBe(`C:\\Users${REDACTED} end`)
    expect(redactSecrets(`line\\n${B64}`)).toBe(`line${REDACTED}`)
    expect(redactSecrets(`["\\n${'Ab1'.repeat(5)}","\\f${'ab'.repeat(8)}"]`)).toBe(
      `["\\n${'Ab1'.repeat(5)}","\\f${'ab'.repeat(8)}"]`,
    )
    // Not random-looking (and, with `z`, no hex run): kept, backslashes and all.
    expect(redactSecrets(`["\\n${'abz'.repeat(12)}"]`)).toBe(`["\\n${'abz'.repeat(12)}"]`)
  })
})

// Every pass above leaves a hex run right after a `\n`, `\t` or `\r` escape: the letter is a word
// character, so the hex pass finds no boundary, and lowercase hex is never random-looking base64.
// One final pass hides it in the finished output, so it can only hide more than the passes did.
describe('redactSecrets — a hex run after a `\\n`, `\\t` or `\\r` escape (#527)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)

  it.each(['n', 't', 'r'])(
    'hides the hex run after a JSON `\\%s` escape, keeping the escape',
    (l) => {
      const text = `{"a":"x\\${l}${HEX} y"}`
      const clean = redactSecrets(text)
      expect(clean).toBe(`{"a":"x\\${l}${REDACTED} y"}`)
      expect(JSON.parse(clean)).toEqual({ a: `x${JSON.parse(`"\\${l}"`) as string}${REDACTED} y` })
      expect(redactSecrets(`{"x\\${l}${HEX.toUpperCase()}":1}`)).toBe(`{"x\\${l}${REDACTED}":1}`)
      expect(redactSecrets(`plain \\${l}${HEX}${HEX} text`)).toBe(`plain \\${l}${REDACTED} text`)
    },
  )

  it.each(['n', 't', 'r'])('hides the hex run after a URL-encoded `\\%s` escape', (l) => {
    expect(redactSecrets(`a %22%5c${l}${HEX}%22 b`)).toBe(`a %22%5c${l}${ENCODED}%22 b`)
    expect(redactSecrets(`q=%5c${l}${HEX}`)).toBe(`q=%5c${l}${ENCODED}`)
  })

  it('reads the backslash as an escape only after an even run of backslashes', () => {
    expect(redactSecrets(`{"a":"\\\\\\n${HEX}"}`)).toBe(`{"a":"\\\\\\n${REDACTED}"}`)
    expect(redactSecrets(`{"a":"\\\\n${HEX}"}`)).toBe(`{"a":"\\\\n${HEX}"}`)
    expect(redactSecrets(`{"a":"\\\\\\\\t${HEX}"}`)).toBe(`{"a":"\\\\\\\\t${HEX}"}`)
    expect(redactSecrets(`a %5c%5C%5cr${HEX} b`)).toBe(`a %5c%5C%5cr${ENCODED} b`)
    expect(redactSecrets(`a %5C%5cn${HEX} b`)).toBe(`a %5C%5cn${HEX} b`)
  })

  it('hides only a whole run of 32 or more hex digits after a lowercase escape letter', () => {
    const kept = [
      `{"a":"\\n${HEX}g"}`,
      `{"a":"\\t${HEX.slice(1)}"}`,
      `a %5cn${HEX.slice(1)} b`,
      `a %5cn${HEX}_x b`,
      `C:\\data\\N${'0123456789ABCDEF'.repeat(2)}01234567 kept`,
    ]
    for (const text of kept) expect(redactSecrets(text)).toBe(text)
    // Main's output for this path: the base64 pass hides the random-looking run, `\N` and all.
    expect(redactSecrets(`C:\\data\\N${HEX}01234567 kept`)).toBe(`C:\\data${REDACTED} kept`)
  })

  it('leaves a marker already in the text alone', () => {
    for (const text of [`{"a":"\\n${REDACTED}"}`, `a %5cn${ENCODED} b`, `a \\t${REDACTED}x b`]) {
      expect(redactSecrets(text)).toBe(text)
    }
  })

  // The final pass only rewrites hex digits the earlier passes left visible.
  it('hides everything the earlier passes hide in the issue and review repros', () => {
    expect(redactSecrets(`a %22%5Cn${HEX}+-zKLlW b`)).toBe(`a %22${REDACTED} b`)
    expect(redactSecrets(`q=%22%5Cn${HEX}-token=hunter2`)).toBe(`q=%22${REDACTED}${REDACTED}`)
    expect(redactSecrets(`q=%22%5Cn${HEX}%2B${'xyz'.repeat(9)}xy+hunter2%22`)).toBe(
      `q=%22${REDACTED}${REDACTED}%22`,
    )
    expect(redactSecrets('msg=%22api_key%3A+abc123+was+rejected+by+server%22')).toBe(
      `msg=%22api_key%3A+${ENCODED}+was+rejected+by+server%22`,
    )
    expect(redactSecrets(`state=%7B%22a%22%3A%22%5cn${HEX}+tail%22%7D`)).toBe(
      `state=%7B%22a%22%3A%22%5cn${ENCODED}+tail%22%7D`,
    )
  })

  it('hides a query value holding an escaped hex run in a URL', () => {
    expect(redactUrl(`/p?q=a%5Cn${HEX}&page=2`)).toBe(`/p?q=${REDACTED}&page=2`)
  })
})

describe('redactSecrets — a hex run after a `\\u` escape (#533)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)

  it('hides the hex run after a JSON `\\u` escape, keeping the escape', () => {
    const clean = redactSecrets(`{"a":"\\u0020${HEX}"}`)
    expect(clean).toBe(`{"a":"\\u0020${REDACTED}"}`)
    expect(JSON.parse(clean)).toEqual({ a: ` ${REDACTED}` })
    expect(redactSecrets(`{"a":"x\\u00a0${HEX}${HEX} y"}`)).toBe(`{"a":"x\\u00a0${REDACTED} y"}`)
    const odd = redactSecrets(`{"a":"\\\\\\u002f${HEX}"}`)
    expect(odd).toBe(`{"a":"\\\\\\u002f${REDACTED}"}`)
    expect(JSON.parse(odd)).toEqual({ a: `\\/${REDACTED}` })
  })

  // An escape for a word character or a backslash may be part of an escape one JSON level down
  // (`\u005c\u006e` is `\n` there, `\\\u0075` the `u` of a `\u` escape), so its run stays.
  it('keeps the run after a `\\u` escape for a word character or a backslash, and every escape', () => {
    const kept = [
      ...['0061', '0039', '005f', '005c'].map((e) => `{"a":"x \\u${e}${HEX}"}`),
      `{"a":"\\\\\\u0061${HEX}"}`,
    ]
    for (const text of kept) expect(redactSecrets(text)).toBe(text)
    const quote = redactSecrets(`{"a":"\\u0022${HEX}"}`)
    expect(quote).toBe(`{"a":"\\u0022${REDACTED}"}`)
    expect(JSON.parse(quote)).toEqual({ a: `"${REDACTED}` })
  })

  /** `text` and the JSON string under its `a`, each parsed: throws where either level breaks. */
  const parseLevels = (text: string): unknown => [
    JSON.parse(text),
    JSON.parse((JSON.parse(text) as { readonly a: string }).a),
  ]

  // An outer `\\u` escape that decodes to part of an escape one JSON level down (review of #533).
  it.each([
    ['a backslash before `n`', `{"a":"{\\"b\\":\\"\\u005c\\u006e${HEX}\\"}"}`],
    ['the `u` of a `\\u` escape', `{"a":"{\\"b\\":\\"\\\\\\u00750061${HEX}\\"}"}`],
    ['a digit of a `\\u` escape', `{"a":"{\\"b\\":\\"\\\\\\u0075\\u00300\\u00301c8${HEX}\\"}"}`],
  ])('keeps both JSON levels valid where an outer escape is %s', (_, text) => {
    expect(parseLevels(text)).toBeDefined()
    const clean = redactSecrets(text)
    expect(parseLevels(clean)).toEqual(parseLevels(text))
    // Lowercase `%5c`: an earlier pass reads `5Cu006e…` after a `%` as a random token.
    const encoded = redactSecrets(`q=${encodeURIComponent(text).replace(/%5C/g, '%5c')}`)
    expect(parseLevels(decodeURIComponent(encoded.slice(2)))).toEqual(parseLevels(text))
  })

  it('hides the hex run after a URL-encoded `\\u` escape', () => {
    expect(redactSecrets(`a %22%5cu0020${HEX}%22 b`)).toBe(`a %22%5cu0020${ENCODED}%22 b`)
    expect(redactSecrets(`q=%5cu0020${HEX}`)).toBe(`q=%5cu0020${ENCODED}`)
    for (const e of ['0061', '005c']) {
      expect(redactSecrets(`q=%5c%5c%5cu${e}${HEX}`)).toBe(`q=%5c%5c%5cu${e}${HEX}`)
    }
  })

  it('reads `\\u` as an escape only after an odd backslash run, before 32 more hex digits', () => {
    const kept = [
      `{"a":"\\u0020${HEX.slice(1)}"}`,
      `{"a":"\\u0020${HEX}g"}`,
      `a %5c%5cu0020${HEX} b`,
      `x \\U0020${HEX.toUpperCase()} y`,
      `{"a":"\\u0020${REDACTED}"}`,
      `a %5cu0020${ENCODED} b`,
    ]
    for (const text of kept) expect(redactSecrets(text)).toBe(text)
  })
})

describe('redactSecrets — an escaped hex run one JSON level down (#539)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)
  const nest = (inner: string): string => JSON.stringify({ a: inner })
  const unnest = (clean: string): unknown =>
    JSON.parse((JSON.parse(clean) as { readonly a: string }).a)

  // `JSON.stringify` writes the inner `\n` as `\\n`: an even run, an escaped backslash and `n`.
  it.each(['\n', '\t', '\r', '\\\n'])('hides the hex run after %j in a nested JSON string', (c) => {
    const text = nest(JSON.stringify({ b: `${c}${HEX} y` }))
    const clean = redactSecrets(text)
    expect(clean).not.toContain(HEX)
    expect(unnest(clean)).toEqual({ b: `${c}${REDACTED} y` })
  })

  it('hides the hex run after a nested `\\u` escape, keeping one for a word character', () => {
    expect(unnest(redactSecrets(nest(`{"b":"\\u0020${HEX}"}`)))).toEqual({ b: ` ${REDACTED}` })
    const word = nest(`{"b":"x\\u0061${HEX}"}`)
    expect(redactSecrets(word)).toBe(word)
  })

  it('hides the hex run after a nested escape in URL-encoded JSON', () => {
    const encoded = encodeURIComponent(nest(JSON.stringify({ b: `\n${HEX}` }))).replace(
      /%5C/g,
      '%5c',
    )
    const clean = redactSecrets(`q=${encoded}`)
    expect(clean).toContain(`%5c%5cn${ENCODED}`)
    expect(unnest(decodeURIComponent(clean.slice(2)))).toEqual({ b: `\n${REDACTED}` })
  })

  // A run of two backslashes is an escape only inside a string opened by an escaped quote; in a
  // top-level string it is a literal backslash, as in a Windows path.
  it('keeps a literal backslash before `n` outside a nested JSON string', () => {
    const kept = [
      JSON.stringify({ p: `C:\\n${HEX}` }),
      JSON.stringify({ p: `C:\\new${HEX}` }),
      nest(JSON.stringify({ p: `C:\\n${HEX}` })),
      JSON.stringify({ a: JSON.stringify({ b: 1 }), p: `C:\\n${HEX}` }),
      `C:\\\\n${HEX} in plain text`,
      `C:\\\\\\\\n${HEX} and D:\\\\\\\\n${HEX} in plain text`,
      `a %22%5c%5cn${HEX} b`,
      nest(JSON.stringify({ b: `\n${REDACTED}` })),
    ]
    for (const text of kept) expect(redactSecrets(text)).toBe(text)
  })
})

// One JSON level down a run of digits after a `\u` escape may be a number (`\u003a` is `:` there):
// a marker in its place would break that level, so the final pass keeps any run that could be part
// of a JSON number, digits with at most one `e`. The same holds for a nested escape (#539). A
// top-level `\n`, `\t` or `\r` run is hidden as the previous release hid it, digits or not.
describe('redactSecrets — an escaped run that could be a JSON number one level down', () => {
  const DIGITS = '1234567890'.repeat(3) + '12'
  const ENCODED = encodeURIComponent(REDACTED)
  /** `text` and the JSON under its `a` string, each parsed: throws where either level breaks. */
  const parseLevels = (text: string): unknown => [
    JSON.parse(text),
    JSON.parse((JSON.parse(text) as { readonly a: string }).a),
  ]
  const urlForm = (text: string): string => `q=${encodeURIComponent(text).replace(/%5C/g, '%5c')}`

  it.each([
    ['a space before a value', `{"a":"{\\"k\\":\\u0020${DIGITS}}"}`],
    ['a colon', `{"a":"{\\"k\\"\\u003a${DIGITS}}"}`],
    ['a comma', `{"a":"[1\\u002c${DIGITS}]"}`],
    ['an opening bracket', `{"a":"\\u005b${DIGITS}]"}`],
    ['a decimal point', `{"a":"[-0\\u002e${DIGITS}]"}`],
    ['a minus sign', `{"a":"[\\u002d${DIGITS}]"}`],
    ['an exponent sign', `{"a":"[1e\\u002b${DIGITS}]"}`],
    ['a line feed', `{"a":"[\\u000a${DIGITS}]"}`],
  ])('keeps a number after a `\\u` escape for %s, so both levels stay valid', (_, text) => {
    expect(parseLevels(text)).toBeDefined()
    expect(redactSecrets(text)).toBe(text)
    const encoded = urlForm(text)
    expect(redactSecrets(encoded)).toBe(encoded)
  })

  it('keeps a number after a nested escape one JSON level down (#539)', () => {
    const text = JSON.stringify({ a: JSON.stringify({ b: `\n${DIGITS}` }) })
    expect(redactSecrets(text)).toBe(text)
  })

  // Known trade-off: the previous release hides these too, and the final pass never shows what an
  // earlier release hid, so `[\t<digits>]` stays invalid one level down.
  it('hides a run after a top-level `\\n`, `\\t` or `\\r` escape even when it is a number', () => {
    for (const l of ['n', 't', 'r']) {
      expect(redactSecrets(`{"a":"[\\${l}${DIGITS}]"}`)).toBe(`{"a":"[\\${l}${REDACTED}]"}`)
      expect(redactSecrets(`{"a":"[\\${l}1234e${DIGITS}]"}`)).toBe(`{"a":"[\\${l}${REDACTED}]"}`)
      expect(redactSecrets(`q=%5c${l}${DIGITS}`)).toBe(`q=%5c${l}${ENCODED}`)
    }
  })

  it('keeps digits with one `e`, the way a number is written', () => {
    const kept = [
      `{"a":"[\\u00201234e${DIGITS}]"}`,
      `{"a":"[\\u0020${DIGITS}e5]"}`,
      `q=%5cu0020${DIGITS}`,
      `q=%5cu00201234e${DIGITS}`,
    ]
    for (const text of kept) expect(redactSecrets(text)).toBe(text)
  })

  it('hides a run with any other hex letter or a second `e`', () => {
    for (const run of [`${DIGITS}a`, `f${DIGITS}`, `12e34e${DIGITS}`]) {
      expect(redactSecrets(`{"a":"[\\u0020${run}]"}`)).toBe(`{"a":"[\\u0020${REDACTED}]"}`)
      expect(redactSecrets(`q=%5cu0020${run}`)).toBe(`q=%5cu0020${ENCODED}`)
      const nested = JSON.stringify({ a: JSON.stringify({ b: `\n${run}` }) })
      expect(redactSecrets(nested)).not.toContain(run)
    }
  })
})

// `b` and `f` are hex digits, so after `\b` or `\f` the hex pass takes the run with its letter and
// stops at a `+`, `-` or `=`; after `\n`, `\t` or `\r` the base64 pass reads the run whole (#527).
describe('redactSecrets — a hex run after a `\\b` or `\\f` escape takes its tail (#534)', () => {
  const HEX = '0123456789abcdef'.repeat(2)

  it.each(['b', 'f', 'n', 't', 'r'])('hides the `-` tail after a JSON `\\%s` escape', (l) => {
    const clean = redactSecrets(`{"a":"x\\${l}${HEX}-AbC9 y"}`)
    expect(clean).toBe(`{"a":"x\\${l}${REDACTED} y"}`)
    expect(JSON.parse(clean)).toEqual({ a: `x${JSON.parse(`"\\${l}"`) as string}${REDACTED} y` })
  })

  it.each(['b', 'f', 'n', 't', 'r'])('hides the `+` tail and padding after `\\%s`', (l) => {
    expect(redactSecrets(`{"a":"\\${l}${HEX}+AbC9=="}`)).toBe(`{"a":"\\${l}${REDACTED}"}`)
  })

  it.each(['b', 'f'])('hides the tail and padding of a run after `\\%s`', (l) => {
    for (const tail of ['-abc9', '+x+y', '==', '-AbC9=']) {
      expect(redactSecrets(`{"a":"\\${l}${HEX}${tail}"}`)).toBe(`{"a":"\\${l}${REDACTED}"}`)
    }
    expect(redactSecrets(`plain \\${l}${HEX}-AbC9 text`)).toBe(`plain ${REDACTED} text`)
  })
})

// `redactEncoded` decodes a `+` as a space, so a hex run in a form-encoded run stopped at it and
// the tail after it stayed beside the marker.
describe('redactSecrets — a form-encoded hex run takes its `+` tail (#535)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)

  it.each(['%5Cb', '%5Cf', '%5cb', ''])(
    "hides the tail after an encoded quote and %j (the issue's text)",
    (e) => {
      for (const tail of ['+-zKLlW', '+zKLlW', '+tail', '+-zKLlW_9']) {
        expect(redactSecrets(`a %22${e}${HEX}${tail} b`)).toBe(`a %22${ENCODED} b`)
      }
      // Every `+` in the tail joins it, not only the first: a later segment was part of it too.
      expect(redactSecrets(`a %22${e}${HEX}+-zKLlW+more b`)).toBe(`a %22${ENCODED} b`)
    },
  )

  it('hides the tail in a form-encoded JSON document and keeps it valid', () => {
    const doc = `{"q":"state=%7B%22a%22%3A%22%5Cf${HEX}+-zKLlW%22%7D+b"}`
    const clean = redactSecrets(doc)
    expect(clean).not.toContain('zKLlW')
    expect(clean).not.toContain(HEX)
    expect(JSON.parse(clean)).toEqual({ q: `state=%7B%22a%22%3A%22${ENCODED}%22%7D+b` })
  })

  it('keeps a form-encoded run that holds nothing to hide as written', () => {
    // The `+` after the run is read as a plus, but the run starts mid-word, so nothing is hidden.
    const kept = `a %22x${HEX}+word b`
    expect(redactSecrets(kept)).toBe(kept)
  })
})

// `encodeURIComponent` never writes a hex digit as `%XX`, but a hand-written one decodes the same,
// so the final pass reads `%30`-`%39`, `%41`-`%46` and `%61`-`%66` as the digits they encode (#540).
describe('redactSecrets — percent-encoded hex digits after an encoded escape (#540)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)
  /** `hex` with every character written as its `%XX` escape. */
  const percent = (hex: string): string =>
    [...hex].map((c) => `%${c.charCodeAt(0).toString(16)}`).join('')
  const DIGITS = percent(HEX)

  it.each(['%5cn', '%5Ct', '%5cr', '%5Cb', '%5cf', '%5cu0020'])(
    'hides percent-encoded hex digits after %s, keeping the escape',
    (e) => {
      expect(redactSecrets(`a ${e}${DIGITS} b`)).toBe(`a ${e}${ENCODED} b`)
    },
  )

  // Decoded, `"\b<hex>"` is a JSON string, so the hex pass already takes it, keeping the escape.
  it.each(['%5cn', '%5Ct', '%5cr', '%5cu0020', '%5Cb', '%5Cf'])(
    'hides them after an encoded quote and %s',
    (e) => {
      expect(redactSecrets(`a %22${e}${DIGITS}%22 b`)).toBe(`a %22${e}${ENCODED}%22 b`)
    },
  )

  it('hides runs mixing written and encoded digits, upper and lower case', () => {
    const mixed = `${HEX.slice(0, 16)}${percent(HEX.slice(16).toUpperCase())}`
    expect(redactSecrets(`q=%5cn${mixed}`)).toBe(`q=%5cn${ENCODED}`)
    expect(redactSecrets(`q=%5cn${percent('0123456789ABCDEF'.repeat(2))}&b=1`)).toBe(
      `q=%5cn${ENCODED}&b=1`,
    )
  })

  it('keeps a run too short to be a token', () => {
    const text = `a %5cn${percent(HEX.slice(1))} b`
    expect(redactSecrets(text)).toBe(text)
  })

  // #560: a run of 32+ hex digits written with `%XX` is hidden with its tail wherever it stands,
  // so what the written-digit pass keeps (a word character after it, a 33rd digit, no escape
  // before it) is hidden here too; the owner ruled over-redaction acceptable.
  it.each([
    [`a %5cn${DIGITS}g b`, `a %5cn${ENCODED} b`],
    [`q=%5cu0061${DIGITS}`, `q=${ENCODED}`],
    [`q=%5cu0020${percent('1234567890'.repeat(4))}`, `q=%5cu0020${ENCODED}`],
    [`a %5c%5cn${DIGITS} b`, `a %5c%5cn${ENCODED} b`],
  ])('hides the percent-written run in %s', (text, clean) => {
    expect(redactSecrets(text)).toBe(clean)
  })
})

// A hex tail on the encoded path is read before the passes that look at the text around the run,
// so a credential name in the tail must already have been seen, and every later segment of the
// tail goes with it; a run of written hex digits ends where it did before #540 when the encoded
// digits after it end in a word character.
describe('redactSecrets — hex tails never hide a credential name (#534, #535, #540)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)

  it.each([
    [`a %22${HEX}+password=hunter2 b`, 'hunter2'],
    [`a %22${HEX}-password=hunter2 b`, 'hunter2'],
    [`a %22${HEX}%2Bpassword=hunter2 b`, 'hunter2'],
    [`a %22${HEX}+token=hunter2&x=1`, 'hunter2'],
    [`x=%22${HEX}+secret=abc+def`, 'abc+def'],
    [`x=%5Cb${HEX}+secret=abc+def`, 'abc+def'],
    [`req=%22${HEX}+Authorization:+Bearer+SECRETabc1234`, 'SECRETabc1234'],
    [`a %22${HEX}+password hunter2 b`, 'hunter2'],
    [`a %22${HEX}+password = hunter2 b`, 'hunter2'],
    [`a %22${HEX}+password: hunter2 b`, 'hunter2'],
    [`x %22${HEX}-session-id=hunter2`, 'hunter2'],
    [`x %22${HEX}+abc-password=hunter2`, 'hunter2'],
    [`<input name="%22${HEX}+password" value="hunter2">`, 'hunter2'],
    [`<input name="%22${HEX}+password%22" value="hunter2">`, 'hunter2'],
    [`{"%22${HEX}+password": "hunter2"}`, 'hunter2'],
    [`{"%22${HEX}-password": "hunter2"}`, 'hunter2'],
  ])('hides the value named after an encoded hex run in %j', (text, secret) => {
    const clean = redactSecrets(text)
    expect(clean).not.toContain(secret)
    expect(clean).not.toContain(HEX)
  })

  it.each([
    [`a %22%5Cn${HEX}+-Ss0+jiZ65x b`, ['Ss0', 'jiZ65x']],
    [`%5Ct${HEX}+4QLZ+2KTjRg%22`, ['4QLZ', '2KTjRg']],
    [`%22%3A%22%5Ct${HEX}+3xU-z+sOw==%22`, ['3xU', 'sOw']],
    [`%22%5Cr${HEX}+Ab9+Cd8+Ef7 b`, ['Ab9', 'Cd8', 'Ef7']],
  ])('hides every `+` segment of the tail in %j', (text, secrets) => {
    const clean = redactSecrets(text)
    for (const secret of [HEX, ...secrets]) expect(clean).not.toContain(secret)
  })

  it.each(['%5Cb', '%5Cf', ''])('hides a later `+` segment after an encoded quote and %j', (e) => {
    expect(redactSecrets(`%22${e}${HEX}+x+y`)).toBe(`%22${ENCODED}`)
    expect(redactSecrets(`a %22${e}${HEX}-x+y b`)).toBe(`a %22${ENCODED} b`)
  })

  // A lowercase tail after a `\n` or `\t` escape is hidden by a later pass, which reads a kept
  // `+` only as written; and a tail goes on past a `%XX` escape in it.
  it.each([
    [`a %22%5Cn${HEX}+wz3%22%22%3A%22%5Cb${HEX} b`, ['wz3']],
    [`a %22%5Ct${HEX}+wz3+qq%22%3A%22%5Cb${HEX} b`, ['wz3', 'qq']],
    [` %5C%22%5Cb${HEX}+x${HEX}%38+-8U4 b`, ['8U4']],
  ])('hides the tail of a form-encoded hex run in %j', (text, secrets) => {
    const clean = redactSecrets(text)
    for (const secret of [HEX, ...secrets]) expect(clean).not.toContain(secret)
  })

  it('hides written hex digits before encoded ones that end in a word character', () => {
    for (const e of ['%5cn', '%5Ct', '%5Cr', '%5Cb', '%5cu0020']) {
      expect(redactSecrets(`x ${e}${HEX}%65%33_uWLn-n y`)).not.toContain(HEX)
    }
    expect(redactSecrets(`x %5cn${HEX}%65%33_uWLn-n y`)).toBe(`x %5cn${ENCODED} y`)
  })
})

// A hex run takes its tail only when the tail holds no word any pass reads as a name (a
// credential word, a prose suffix like `mypwd` or `xsid`, `Bearer`, an HTML attribute name):
// otherwise the tail is read as before #534, a hex run inside it hidden on its own, and a form `+`
// in it still decodes as a space. A `%2B` the text itself writes stays `%2B`.
describe('redactSecrets — a hex run never takes a tail a later pass reads (#534 review)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const HEX2 = 'fedcba9876543210'.repeat(2)

  it.each([
    `x ${HEX}+password+${HEX2} y`,
    `x ${HEX}-session-${HEX2} y`,
    `x ${HEX}+key+${HEX2}`,
    `id=${HEX}-session-${HEX2}`,
    `{"a":"${HEX}+password+${HEX2}"}`,
    `{"a":"\\b${HEX}+key+${HEX2}"}`,
    `a %22${HEX}-token-${HEX2}+x b`,
  ])('hides a hex run inside a tail that holds a name in %j', (text) => {
    const clean = redactSecrets(text)
    expect(clean).not.toContain(HEX)
    expect(clean).not.toContain(HEX2)
  })

  it.each([
    [`%7B%22token%22%3A%22abc%22%7D+sid%2Bx=hunter2`, 'sid%2Bx='],
    [`%7B%22token%22%3A%22abc%22%7D+pass%2Bx=hunter2`, 'pass%2Bx='],
    [`%7B%22token%22%3A%22abc%22%7D+auth%2Bv=hunter2`, 'auth%2Bv='],
    [`%22${HEX}+pass%2Bx=hunter2`, 'pass%2Bx='],
    [`%22${HEX}+x+pass%2Bword=hunter2`, 'pass%2Bword='],
  ])('keeps a written plus escape in a query name in %j', (text, name) => {
    const clean = redactSecrets(text)
    expect(clean).toContain(`${name}${REDACTED}`)
    expect(clean).not.toContain('hunter2')
  })

  it.each([
    [`q=%7B%22a%22%3A%22${HEX}+Bearer+sk.live~XyZ123secret%22%7D`, 'XyZ123secret'],
    [`%22${HEX}+Bearer+abc%2Fdef.ghi%22`, 'def.ghi'],
    [`%22${HEX}-Bearer+abc.def`, 'abc.def'],
    [`%22${HEX}+mypwd+hunter2.longsecretvalue`, 'longsecretvalue'],
    [`%22${HEX}+xsid+hunter2.longsecretvalue`, 'longsecretvalue'],
    [`%22${HEX}+myapikey+hunter2.longsecretvalue`, 'longsecretvalue'],
    [`%7B%22a%22%3A%22%5Cb${HEX}+Bearer+abc.def%22%7D`, 'abc.def'],
  ])('decodes a form `+` in a tail holding a name as a space in %j', (text, secret) => {
    const clean = redactSecrets(text)
    expect(clean).not.toContain(secret)
    expect(clean).not.toContain(HEX)
  })

  it.each([
    [`%22${HEX}-Bearer sk.live.QZqzQZqz`, 'QZqzQZqz'],
    [`%22${HEX}%2Bmypwd hunter2secret`, 'hunter2secret'],
    [`%22${HEX}-xsid hunter2secret`, 'hunter2secret'],
    [`%7B%22a%22%3A%22${HEX}-myapikey: hunter2secret`, 'hunter2secret'],
    [`<input id=%22${HEX}-name="password" value="hunter2">`, 'hunter2'],
  ])('leaves a prose name in the tail for the pass after the encoded run in %j', (text, secret) => {
    const clean = redactSecrets(text)
    expect(clean).not.toContain(secret)
    expect(clean).not.toContain(HEX)
  })

  it.each([
    [`%22%5Cf${HEX}%2bQQzq9+7Q7Zqz7ZQz-Authorization.x%22`, '7Q7Zqz7ZQz'],
    [`%22${HEX}%2BQQzq9+7Q7Zqz7ZQz-Authorizations%22`, '7Q7Zqz7ZQz'],
  ])('leaves a tail before a form `+` for the base64 run across it in %j', (text, secret) => {
    const clean = redactSecrets(text)
    expect(clean).not.toContain(secret)
    expect(clean).not.toContain(HEX)
  })
})

// Every pass before the hex pass reads a decoded form run with its `+` as a space, as before #535:
// a name ending in hex digits keeps the space before its `=` or `:`, a value never runs on into
// the word after the `+`, a hex run is only what that text holds (never the digits of a `%XX`
// escape), and the run is redacted only where it was before, so a base64 run across the written
// text is still read whole. Only the hex pass reads a space after a hex run as the `+` it was.
describe('redactSecrets — a form `+` stays a space for every pass before the hex pass (#535 review)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const ENCODED = encodeURIComponent(REDACTED)

  it.each([
    [`%22token${HEX}+%3D+hunter2secret`, 'hunter2secret'],
    [`%22token${HEX}+%3Dhunter2secret`, 'hunter2secret'],
    [`%22api-key-${HEX}+%3D+hunter2secret`, 'hunter2secret'],
    [`%22session_${HEX}+%3A+hunter2secret`, 'hunter2secret'],
    [`%22mypassword${HEX}+%3A+hunter2`, 'hunter2'],
    [`%22x-auth-${HEX}+%3A+hunter2`, 'hunter2'],
    [`a=%22token${HEX}+%3D+hunter2secret&b=1`, 'hunter2secret'],
    [`%7B%22a%22%3A%22token${HEX}+%3D+hunter2%22%7D`, 'hunter2'],
    [`%22token${HEX}-+%3D+hunter2`, 'hunter2'],
  ])('hides the value of a name that ends in hex digits in %j', (text, secret) => {
    expect(redactSecrets(text)).not.toContain(secret)
  })

  it.each([
    [`%22key%3A28899a7e7483ee87dd436ea8fa4a7c+.otp+hunter2secret`, 'hunter2secret'],
    [`sid%3Dee41b6aa45d238297070d13a198db2+%3Esecret%22%3Ahunter2secret`, 'hunter2secret'],
    [`Auth%3D0105A9Eec0eaa75ee6cA8Cef3EA964+.key%22%3Ahunter2secret`, 'hunter2secret'],
    [`%22password%3D8f66C7A8DB68B864fc41fbC06eECFd+%3auth:hunter2secret`, 'hunter2secret'],
    [`secret+d5bc37b397b12a762376a7f949dcece8+%2aapikey+hunter2secret%22`, 'hunter2secret'],
    [`%22${HEX}+=cookie%=hunter2secret`, 'hunter2secret'],
    [`key%22C947f36cC49F6a4a76f9d580bFcd554+=csrf:\\"hunter2secret`, 'hunter2secret'],
  ])(
    'never joins the word after a form `+` to a value or a pair before it in %j',
    (text, secret) => {
      expect(redactSecrets(text)).not.toContain(secret)
    },
  )

  it.each([
    [`%22Zk9xQ2Vw+_${HEX}+C%22`, 'Zk9xQ2Vw'],
    ['WqVzSEN18+_ba08d176bc8937a7afbbfe9e9543e966+C%22', 'WqVzSEN18'],
    ['%22WqPzSEN63%20secret8f0da7414f66c8d3dd32ef5fe27bf7d0+%3A4', 'WqPzSEN63'],
    ['%22WqKzSEN17%208a15c98bda176608f038722b04c05f+W5Cb06484c3245de3be60e2ec0c10end', 'WqKzSEN17'],
  ])('leaves a base64 run across the written text whole in %j', (text, secret) => {
    expect(redactSecrets(text)).not.toContain(secret)
  })

  it('keeps the space before a form `+` tail that ends the run', () => {
    expect(redactSecrets(`%22${HEX}+`)).toBe(`%22${ENCODED}+`)
    expect(redactSecrets(`%22${HEX}+%2A`)).toBe(`%22${ENCODED}+*`)
  })
})

describe('redactSecrets — credential headers in JSON strings stay valid JSON (#518)', () => {
  const S = 'S3CRETVALUE'
  const quoted = `"${REDACTED}"`

  /** `value` as JSON, then nested `levels` times as a JSON string under `log`. */
  const nest = (value: unknown, levels: number): string => {
    let text = JSON.stringify(value)
    for (let level = 0; level < levels; level += 1) text = JSON.stringify({ log: text })
    return text
  }
  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }

  it('closes the string a header starts in and hides every later string or scalar on its line', () => {
    expect(redactSecrets(nest({ a: `GET /x Cookie: sid=${S}`, b: S, n: 1 }, 0))).toBe(
      `{"a":"GET /x Cookie: ${REDACTED}",${quoted}:${quoted},${quoted}:${quoted}}`,
    )
    // A header in a key: the key closes after it, and its value goes too.
    expect(redactSecrets(`{"set-cookie=1":"${S}","n":2}`)).toBe(
      `{"set-cookie: ${REDACTED}":${quoted},${quoted}:${quoted}}`,
    )
  })

  it.each(['cookie', 'Set-Cookie', 'authorization', 'Proxy-Authorization', 'X-Api-Key'])(
    'redacts a %s header in a JSON string to valid JSON',
    (name) => {
      expect(redactSecrets(`["x","${name}: ${S}","${S}",true]`)).toBe(
        `["x","${name}: ${REDACTED}",${quoted},${quoted}]`,
      )
    },
  )

  it.each([0, 1, 2])('redacts a cookie header at nesting level %i to valid JSON', (n) => {
    const out = redactSecrets(nest({ a: `GET /x cookie=sid=${S}`, b: S, n: 1 }, n))
    expect(parses(out)).toBe(true)
    expect(out).not.toContain(S)
    expect(out).toContain(`GET /x cookie: ${REDACTED}`)
  })

  it('keeps the outer string open only as far as the header at level 1', () => {
    expect(redactSecrets(nest({ a: `cookie=${S}`, b: S }, 1))).toBe(
      `{"log":"{\\"a\\":\\"cookie: ${REDACTED}"}`,
    )
  })

  it('ends each header at its line end in pretty-printed JSON', () => {
    const text = JSON.stringify(
      { a: `cookie=${S}`, b: 'keep', c: [`authorization: Basic ${S}`, 1], d: 2 },
      null,
      2,
    )
    expect(redactSecrets(text)).toBe(
      JSON.stringify(
        { a: `cookie: ${REDACTED}`, b: 'keep', c: [`authorization: ${REDACTED}`, 1], d: 2 },
        null,
        2,
      ),
    )
  })

  it('reads a header outside JSON to its line end, as before', () => {
    expect(redactSecrets(`{"a":"cookie=${S}"} tail\nnext`)).toBe(`{"a":"cookie: ${REDACTED}\nnext`)
  })
})

describe('redactSecrets — credential headers after escapes and in keys (#526, #529-#532)', () => {
  const S = 'S3CRETVALUE'
  const quoted = `"${REDACTED}"`
  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }

  it("redacts a header right after a one-letter JSON escape (#529, the issue's document)", () => {
    const out = redactSecrets(`{"a":"x\\nCookie: Basic ${S}"}`)
    expect(out).toBe(`{"a":"x\\nCookie: ${REDACTED}"}`)
    expect(parses(out)).toBe(true)
  })

  it.each(['\b', '\f', '\n', '\r', '\t'])(
    'redacts a header after the %j escape (#529)',
    (escape) => {
      const out = redactSecrets(JSON.stringify({ a: `x${escape}Authorization: Basic ${S}`, b: S }))
      expect(out).toBe(
        `{"a":${JSON.stringify(`x${escape}`).slice(0, -1)}Authorization: ${REDACTED}",${quoted}:${quoted}}`,
      )
      expect(parses(out)).toBe(true)
    },
  )

  it('redacts a header after a written escape outside JSON too (#529)', () => {
    expect(redactSecrets(`log x\\nCookie: id=1; ${S}`)).toBe(`log x\\nCookie: ${REDACTED}`)
  })

  it.each(['\\t', '\\u0009', '\\u0020', ' \\t\\u0020'])(
    'redacts a header with JSON-escaped whitespace %s before its separator (#526, #532)',
    (space) => {
      const out = redactSecrets(`{"a":"Cookie${space}: Basic ${S}","b":"${S}"}`)
      expect(out).toBe(`{"a":"Cookie: ${REDACTED}",${quoted}:${quoted}}`)
      expect(parses(out)).toBe(true)
      expect(redactSecrets(`{"a":"Authorization${space}= x ${S}"}`)).toBe(
        `{"a":"Authorization: ${REDACTED}"}`,
      )
    },
  )

  it('hides the value of a key holding a header on later lines outside JSON (#530)', () => {
    expect(redactSecrets(`#{"a":"Cookie: =x": [\n "${S}"]}`)).toBe(`#{"a":"Cookie: ${REDACTED}}`)
    expect(redactSecrets(`#{"\\nAuthorization: x": {\n "a": "${S}"\n}}\nnext`)).toBe(
      `#{"\\nAuthorization: ${REDACTED}}\nnext`,
    )
    // One JSON level down, the key and its value at that level.
    expect(redactSecrets(`#{\\"cookie: x\\": [\n\\"${S}\\"]} tail`)).toBe(
      `#{\\"cookie: ${REDACTED}} tail`,
    )
  })

  it('keeps later lines after a header key whose value ends on its line (#530)', () => {
    expect(redactSecrets(`#{"cookie: x": 1,\n "b": "keep"}`)).toBe(
      `#{"cookie: ${REDACTED}\n "b": "keep"}`,
    )
    // A header in a value: the quote after it closes no key.
    expect(redactSecrets(`#{"a": "cookie: x",\n "b": "keep"}`)).toBe(
      `#{"a": "cookie: ${REDACTED}\n "b": "keep"}`,
    )
    expect(redactSecrets(`#cookie: x\n"b": "keep"`)).toBe(`#cookie: ${REDACTED}\n"b": "keep"`)
  })

  it.each([0, 2])(
    'hides the whole value of a JSON key holding a header at indent %i (#531)',
    (indent) => {
      for (const [key, value] of [
        ['\nSet-Cookie: x', [null, S]],
        ['\nAuthorization: x', { a: S }],
        ['Proxy-Authorization: x', { a: [S, { b: S }] }],
      ] as const) {
        const out = redactSecrets(JSON.stringify({ [key]: value, n: 1 }, null, indent))
        const name = key.replace(': x', `: ${REDACTED}`)
        // Compact JSON is one line, so the header's line takes the later key too.
        expect(out).toBe(
          indent === 0
            ? `{${JSON.stringify(name)}:${quoted},${quoted}:${quoted}}`
            : JSON.stringify({ [name]: REDACTED, n: 1 }, null, indent),
        )
        expect(parses(out)).toBe(true)
      }
    },
  )

  it('hides a header inside a key value hidden whole once (#530, #531)', () => {
    const doc = JSON.stringify({ '\ncookie: x': ['cookie: y', S], b: 'keep' }, null, 2)
    expect(redactSecrets(doc)).toBe(
      JSON.stringify({ [`\ncookie: ${REDACTED}`]: REDACTED, b: 'keep' }, null, 2),
    )
    // The key's value ends the document.
    expect(redactSecrets(JSON.stringify({ '\ncookie: x': [S] }, null, 2))).toBe(
      JSON.stringify({ [`\ncookie: ${REDACTED}`]: REDACTED }, null, 2),
    )
    expect(redactSecrets(`#"cookie: x": [\n"cookie: y",\n"${S}"]\nnext`)).toBe(
      `#"cookie: ${REDACTED}\nnext`,
    )
  })

  it("hides the value of a later header key on a header's line (#530, #531)", () => {
    expect(redactSecrets(`#{"a":"Cookie: x", "\\ncookie: y": [\n"${S}"]}\nnext`)).toBe(
      `#{"a":"Cookie: ${REDACTED}}\nnext`,
    )
    expect(
      redactSecrets(`#{"a":"Cookie: x", "b": 1, "Authorization: y": {\n"c": "${S}"}}\nnext`),
    ).toBe(`#{"a":"Cookie: ${REDACTED}}\nnext`)
    const doc = `{"a":"cookie: x","\\nAuthorization: y":[\n"${S}"],"n":1}`
    expect(redactSecrets(doc)).toBe(`{"a":"cookie: ${REDACTED}",${quoted}:${quoted},"n":1}`)
    const later = `{"a":"cookie: x","b":1,"Authorization: y":{\n"c":"${S}"},"n":1}`
    const out = redactSecrets(later)
    expect(out).toBe(`{"a":"cookie: ${REDACTED}",${quoted}:${quoted},${quoted}:${quoted},"n":1}`)
    expect(parses(out)).toBe(true)
  })
})

describe('redactSecrets — credential headers after `\\u` escapes and nested escapes (#556, #557)', () => {
  const S = 'S3CRETVALUE'
  const quoted = `"${REDACTED}"`
  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }
  /** `text` (a JSON document) nested `levels` times as a JSON string under `log`. */
  const nestText = (text: string, levels: number): string => {
    let nested = text
    for (let level = 0; level < levels; level += 1) nested = JSON.stringify({ log: nested })
    return nested
  }

  it("redacts a header right after a `\\u` escape (#556, the issue's document)", () => {
    const out = redactSecrets(`{"a":"x\\u000aCookie: Basic ${S}"}`)
    expect(out).toBe(`{"a":"x\\u000aCookie: ${REDACTED}"}`)
    expect(parses(out)).toBe(true)
  })

  it.each(['\\u000a', '\\u000A', '\\u000d', '\\u0009', '\\u0020'])(
    'redacts a header after the %s escape (#556)',
    (escape) => {
      const out = redactSecrets(`{"a":"x${escape}Authorization: Basic ${S}","b":"${S}"}`)
      expect(out).toBe(`{"a":"x${escape}Authorization: ${REDACTED}",${quoted}:${quoted}}`)
      expect(parses(out)).toBe(true)
    },
  )

  it('redacts a header after a written `\\u` escape outside JSON too (#556)', () => {
    expect(redactSecrets(`log x\\u000aCookie: id=1; ${S}`)).toBe(`log x\\u000aCookie: ${REDACTED}`)
  })

  it.each([1, 2])(
    'redacts a header after a `\\u` escape at nesting level %i to valid JSON (#556)',
    (levels) => {
      const out = redactSecrets(nestText(`{"a":"x\\u000aCookie: Basic ${S}","b":1}`, levels))
      expect(parses(out)).toBe(true)
      expect(out).not.toContain(S)
      expect(out).toContain(`Cookie: ${REDACTED}`)
    },
  )

  it("redacts a header with an escaped tab one level down before its separator (#557, the issue's document)", () => {
    const out = redactSecrets(`{"a":"Cookie \\\\t : Basic ${S}"}`)
    expect(out).toBe(`{"a":"Cookie: ${REDACTED}"}`)
    expect(parses(out)).toBe(true)
  })

  it.each(['\\\\t', '\\\\u0009', '\\\\u0020', '\\\\\\\\t', ' \\\\t\\t\\\\u0020'])(
    'redacts a header with nested escaped whitespace %s before its separator (#557)',
    (space) => {
      const out = redactSecrets(`{"a":"Cookie${space}: Basic ${S}","b":"${S}"}`)
      expect(out).toBe(`{"a":"Cookie: ${REDACTED}",${quoted}:${quoted}}`)
      expect(parses(out)).toBe(true)
      expect(redactSecrets(`log Authorization${space}= x ${S}`)).toBe(
        `log Authorization: ${REDACTED}`,
      )
    },
  )

  it.each([1, 2])(
    'redacts a header with an escaped tab at nesting level %i to valid JSON (#557)',
    (levels) => {
      const doc = nestText(JSON.stringify({ a: `Cookie \t : Basic ${S}`, b: 1 }), levels)
      const out = redactSecrets(doc)
      expect(parses(out)).toBe(true)
      expect(out).not.toContain(S)
      expect(out).toContain(`Cookie: ${REDACTED}`)
    },
  )
})

describe('redactSecrets — URL-encoded runs after a JSON escape stay valid JSON (#519)', () => {
  const S = 'S3CRETVALUE'
  // Long, mixed-case, with digits: a base64 run that is redacted.
  const B64 = 'Ab1'.repeat(12)
  const ENCODED_REDACTED = encodeURIComponent(REDACTED)

  it("keeps the escape whose letter starts a run that is redacted from its start (the issue's document)", () => {
    expect(redactSecrets(`{"a":"\\nn${B64}%22"}`)).toBe(`{"a":"\\n${ENCODED_REDACTED}%22"}`)
  })

  it.each(['\n', '\t', '\r', '\b', '\f'])('keeps the %j escape before a redacted run', (escape) => {
    expect(redactSecrets(JSON.stringify({ x: `${escape}n${B64}%22`, n: 1 }))).toBe(
      JSON.stringify({ x: `${escape}${ENCODED_REDACTED}%22`, n: 1 }),
    )
  })

  it('hides a \\u escape whose digits the redaction took, backslash and all', () => {
    expect(redactSecrets(`["\\u00e9${B64}%22"]`)).toBe(`["${ENCODED_REDACTED}%22"]`)
    // An escaped backslash before it stays.
    expect(redactSecrets(`["\\\\\\u00e9${B64}%22"]`)).toBe(`["\\\\${ENCODED_REDACTED}%22"]`)
  })

  it('keeps a run whose escape the redaction left in place as it was read', () => {
    expect(redactSecrets(`["\\u0001token%3D${S}%22"]`)).toBe(
      `["\\u0001token%3D${ENCODED_REDACTED}%22"]`,
    )
    expect(redactSecrets(`{"a":"\\ntoken%3D${S}%22"}`)).toBe(
      `{"a":"\\ntoken%3D${ENCODED_REDACTED}%22"}`,
    )
    // The run is read with the escape letter, as before: `\t` + `oken=` still reads as `token=`.
    expect(redactSecrets(`{"a":"\\token%3D${S}%22"}`)).toBe(
      `{"a":"\\token%3D${ENCODED_REDACTED}%22"}`,
    )
  })

  it('takes the letter with the run after an escaped backslash or outside JSON', () => {
    // `\\` is an escaped backslash, so the `n` after it is text.
    expect(redactSecrets(`["\\\\n${B64}%22"]`)).toBe(`["\\\\${ENCODED_REDACTED}%22"]`)
    expect(redactSecrets(`x \\n${B64}%22`)).toBe(`x \\${ENCODED_REDACTED}%22`)
    expect(redactSecrets(`["\\nn${B64}%22"] tail`)).toBe(`["\\${ENCODED_REDACTED}%22"] tail`)
  })
})

describe('redactSecrets — a hidden run never splits a %XX escape (#542)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  /** The query value of `text`, decoded and parsed as JSON. */
  const parseQuery = (text: string): { readonly a: string } =>
    JSON.parse(decodeURIComponent(text.slice('q='.length))) as { readonly a: string }

  it("hides the whole escape the run starts in (the issue's nested JSON)", () => {
    const input = `q=${encodeURIComponent(JSON.stringify({ a: JSON.stringify({ b: `\n${HEX}` }) }))}`
    const out = redactSecrets(input)
    expect(out).toBe(`q=%7B%22a%22%3A%22%7B%5C%22b%5C%22%3A%5C%22${REDACTED}%5C%22%7D%22%7D`)
    expect(() => decodeURIComponent(out)).not.toThrow()
    expect(JSON.parse(parseQuery(out).a)).toEqual({ b: REDACTED })
  })

  it('takes the encoded backslash run before the escape, so every level stays JSON', () => {
    // Three JSON levels: the `\n` is written `%5C%5C%5C%5Cn` at the top.
    const nested = `q=${encodeURIComponent(
      JSON.stringify({ a: JSON.stringify({ b: JSON.stringify({ c: `\n${HEX}` }) }) }),
    )}`
    expect(nested).toContain('%5C%5C%5C%5Cn')
    const out = redactSecrets(nested)
    expect(out).not.toContain(HEX)
    expect(out).not.toMatch(/%(?![0-9A-F]{2})/i)
    const middle = JSON.parse(parseQuery(out).a) as { readonly b: string }
    expect(JSON.parse(middle.b)).toEqual({ c: REDACTED })
  })

  it('hides an escape before a hex run the hex pass takes', () => {
    expect(redactSecrets(`x=%2F${HEX}`)).toBe(`x=${REDACTED}`)
    expect(redactSecrets(`x=%5C%5C%2F${HEX}&y=1`)).toBe(`x=${REDACTED}&y=1`)
    expect(() => decodeURIComponent(redactSecrets(`x=%2F${HEX}`))).not.toThrow()
  })

  it('takes a literal backslash run before the escape too, so JSON around it stays valid', () => {
    const B64 = 'Ab1'.repeat(11)
    // One literal backslash in the JSON string, before a URL-encoded run.
    expect(redactSecrets(`{"p":"a\\\\%2F${B64}"}`)).toBe(`{"p":"a${REDACTED}"}`)
    expect(redactSecrets(`{"p":"a\\\\%5C%2F${HEX}"}`)).toBe(`{"p":"a${REDACTED}"}`)
    expect(redactSecrets(`x \\%2F${B64} y`)).toBe(`x ${REDACTED} y`)
    for (const text of [`{"p":"a\\\\%2F${B64}"}`, `x \\%2F${B64} y`]) {
      expect(() => decodeURIComponent(redactSecrets(text))).not.toThrow()
    }
  })

  it('keeps a run after an escape that the passes leave alone', () => {
    const word = `%20${'abcdefghij'.repeat(4)}`
    expect(redactSecrets(word)).toBe(word)
  })

  it('leaves a % that starts no escape as before', () => {
    const run = `Zq${HEX}Zz`
    expect(redactSecrets(`50%${run}`)).toBe(`50%${REDACTED}`)
    expect(redactSecrets(`50%%${run}`)).toBe(`50%%${REDACTED}`)
  })
})

describe('redactSecrets — a hidden run takes the whole UTF-8 character it starts in (#546)', () => {
  const HEX = '0123456789abcdef'.repeat(2)
  const B64 = 'Ab1Cd2Ef3Gh4Ij5Kl6Mn7Op8Qr9St0Uv'

  it.each<readonly [string, string, string]>([
    ['é (2 bytes)', 'caf%C3%A9', 'caf'],
    ['“ (3 bytes)', 'msg=%E2%80%9C', 'msg='],
    ['😀 (4 bytes)', 'e=%F0%9F%98%80', 'e='],
    ['lowercase é', 'caf%c3%a9', 'caf'],
    ['lowercase “', 'msg=%e2%80%9c', 'msg='],
    ['lowercase 😀', 'e=%f0%9f%98%80', 'e='],
  ])(
    "hides %s with a base64 run in its last byte, so the text decodes (the issue's cases)",
    (_, before, kept) => {
      const out = redactSecrets(`${before}${B64}%E2%80%9D`)
      expect(out).toBe(`${kept}${REDACTED}%E2%80%9D`)
      expect(decodeURIComponent(out)).toBe(`${decodeURIComponent(kept)}${REDACTED}”`)
    },
  )

  it('takes the encoded and literal backslash runs before the character too', () => {
    expect(redactSecrets(`x=%5C%5C%C3%A9${HEX}&y=1`)).toBe(`x=${REDACTED}&y=1`)
    const doc = `{"u":"q=%5C%5C%E2%82%AC${HEX}","v":"a\\\\%F0%9F%98%80${B64}"}`
    const out = redactSecrets(doc)
    expect(out).toBe(`{"u":"q=${REDACTED}","v":"a${REDACTED}"}`)
    const parsed = JSON.parse(out) as { readonly u: string; readonly v: string }
    expect(decodeURIComponent(parsed.u)).toBe(`q=${REDACTED}`)
  })

  it.each([
    // the byte before the run is no lead or the character is cut short
    'x%80%A9',
    'x%C3%80%A9',
    'x%E2%A9',
    'x%F0%9F%A9',
    // C0 and C1 are overlong leads; F5 and up are no leads
    'x%C0%A9',
    'x%C1%A9',
    'x%F5%80%80%A9',
    // the second byte is out of range for E0, ED, F0 and F4
    'x%E0%80%A9',
    'x%ED%A0%A9',
    'x%F0%80%80%A9',
    'x%F4%90%80%A9',
  ])('leaves stray bytes before the escape alone: %s', (before) => {
    expect(redactSecrets(`${before}${B64}`)).toBe(`${before.slice(0, -3)}${REDACTED}`)
  })

  it('leaves a lead byte alone when the run starts in no continuation byte', () => {
    expect(redactSecrets(`x%C3%2F${B64}`)).toBe(`x%C3${REDACTED}`)
  })
})

describe('redactSecrets — long JSON numbers stay valid JSON (#520)', () => {
  // 35 digits: a hex run of 32 or more characters.
  const DIGITS = '12345678901234567890123456789012345'

  it("hides a long number as a JSON string (the issue's document)", () => {
    expect(redactSecrets(`[${DIGITS}]`)).toBe(`["${REDACTED}"]`)
  })

  it.each([`-${DIGITS}`, `1.${DIGITS}`, `${DIGITS}E+5`, `-1.5e${DIGITS}`, `${DIGITS}.25e-7`])(
    'hides the whole number %s, sign, fraction and exponent too',
    (number) => {
      expect(redactSecrets(`{"n": ${number}, "m": 7}`)).toBe(`{"n": "${REDACTED}", "m": 7}`)
    },
  )

  it('keeps short numbers and other scalars, and still redacts runs in strings', () => {
    const doc = `[1234567890123456789012345678901, true, null, "id ${DIGITS} end", -${DIGITS}]`
    expect(redactSecrets(doc)).toBe(
      `[1234567890123456789012345678901, true, null, "id ${REDACTED} end", "${REDACTED}"]`,
    )
  })

  it('keeps the reading of text that is not one JSON document', () => {
    // The hex run takes `+5` as its tail, as the base64 pass would (#534).
    expect(redactSecrets(`[-${DIGITS}E+5] tail`)).toBe(`[-${REDACTED}] tail`)
    expect(redactSecrets(`id -1.${DIGITS}`)).toBe(`id -1.${REDACTED}`)
  })
})

describe('redactSecrets — names are read after escapes decode (#596)', () => {
  const V = 'S3CRETv'
  const HEX = 'c0ffee0123456789abcdef0123456789abcdef'
  const HEX31 = '0123456789abcdef0123456789abcde'
  const DIGITS40 = '0123456789'.repeat(4)

  /** `text` with every character percent-encoded. */
  const percent = (text: string): string =>
    Array.from(text, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`).join('')

  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }

  /**
   * `text` as written (level 0), JSON-stringified under `log` one to three times (levels 1-3), and
   * pretty-printed inside a document, so every escape in it is also met one, two and three levels deep.
   */
  function forms(text: string): readonly string[] {
    const out = [text]
    let nested = text
    for (let level = 1; level <= 3; level += 1) {
      nested = JSON.stringify({ log: nested })
      out.push(nested)
    }
    out.push(JSON.stringify({ log: text, n: 1 }, null, 2))
    if (parses(text)) out.push(JSON.stringify(JSON.parse(text), null, 2))
    return out
  }

  /** Each form that keeps a fragment of a secret, or that was JSON and no longer parses. */
  function failures(text: string, secrets: readonly string[]): readonly string[] {
    const bad: string[] = []
    for (const input of forms(text)) {
      const out = redactSecrets(input)
      if (secrets.some((secret) => out.includes(secret))) bad.push(`leak: ${input} -> ${out}`)
      if (parses(input) && !parses(out)) bad.push(`invalid: ${input} -> ${out}`)
    }
    return bad
  }

  it.each<readonly [string, string, readonly string[]]>([
    ['#480', `<input name="password" value="${V}">`, [V]],
    ['#480', `{"html":"<input name=\\"password\\" value=\\"${V}\\">"}`, [V]],
    ['#488', 'msg=%22hi%22%20password%3A%20S3%26CRETv', ['CRETv']],
    ['#488', 'msg=%22hi%22%20token%3DS3%26CRETv', ['CRETv']],
    ['#488', 'msg=%22hi%22%20token%3DS3%23CRETv', ['CRETv']],
    ['#488', 'msg=%22hi%22%20token%3DS3%3BCRETv', ['CRETv']],
    ['#488', 'msg=%22hi%22%20token%3DS3%27CRETv', ['CRETv']],
    ['#489', `log /cb?a=/b?code=${V}&s=%22x%22`, [V]],
    ['#489', `GET /a?f=%22a%22&next=%2Fcb%3Fcode%3D${V}`, [V]],
    ['#489', `GET /a?f=%22a%22&next=%2Fcb%3Fdevice_code%3D${V}`, [V]],
    ['#489', `GET /a?f=%22a%22&next=%2Fcb%3Fcode_verifier%3D${V}`, [V]],
    ['#489', `log /cb?a=/b?passcode=${V}&s=%22x%22`, [V]],
    ['#493', `<meta name='password' content="${V}">`, [V]],
    ['#493', `<meta name='password'\ncontent="${V}">`, [V]],
    ['#493', `<meta name=password\tcontent="${V}">`, [V]],
    ['#504', `<input class="x" name='password' value='abc\nvalue="${V}">`, [V]],
    ['#504', `<meta class="x" name='password' content='abc\ncontent="${V}">`, [V]],
    ['#504', `<input class="x" name="password" value="abc\nvalue='${V}'>`, [V]],
    ['#510', `["token: ","${V}"]`, [V]],
    ['#510', `{"log":["password: ","${V}"]}`, [V]],
    ['#511', `content='token': ${V}`, [V]],
    ['#511', `<meta content='token': ${V}>`, [V]],
    ['#560', `{"a":"\\n${HEX}-abc9"}`, ['abc9', '89abcdef01']],
    ['#560', `%5Cn${HEX}-abc9`, ['abc9', '89abcdef01']],
    ['#560', `%5Cn${percent(DIGITS40)}+abc9`, ['abc9', percent('789012')]],
    ['#560', `q=${percent(DIGITS40)}`, [percent('789012')]],
    ['#560', `{"a":"\\n${percent(DIGITS40)}"}`, [percent('789012')]],
    ['#560', `%22%5Cb${HEX}+-zKLlW==`, ['zKLlW', '==']],
    ['#566', `postgres://user:${V}@host/db`, [V]],
    ['#566', `scheme://user:${V}@host`, [V]],
    ['#566', `postgres%3A%2F%2Fuser%3A${V}%40host`, [V]],
    ['#567', `%22%5Cb${HEX}%38+-8U4`, ['8U4']],
    ['#572', `x %5cn${percent('c0ffee1234567890abc')}${HEX31} y`, [HEX31.slice(-12)]],
    ['#572', `%22x %5cn${percent('c0ffee1234567890abc')}${HEX31} y%22`, [HEX31.slice(-12)]],
    ['#572', `x %5cn${percent('c0ffe')}${HEX31} y`, [HEX31.slice(-12)]],
    ['#574', `%7B%22token%22%3A%22abc%22%7D+api%2Bkey=${V}`, [V]],
    ['#574', `a=1&api+key=${V}&b=2`, [V]],
    ['#576', `{"a":"Cookie\\u003a Basic ${V}"}`, [V]],
    ['#576', `{"a":"Cookie\\u003d Basic ${V}"}`, [V]],
    ['#576', `{"a":"Cookie\\u003A Basic ${V}"}`, [V]],
    ['#576', `{"a":"Authorization\\u003a Basic ${V}"}`, [V]],
    ['#576', `{"a":"Cookie \\u003a Basic ${V}"}`, [V]],
    ['#576', `{"a":"x\\nX-Api-Key\\u003d ${V}"}`, [V]],
    ['#577', `{"a":"Cookie\\r: Basic ${V}"}`, [V]],
    ['#577', `{"a":"Cookie\\u000d: Basic ${V}"}`, [V]],
    ['#577', `{"a":"Cookie\\r\\n: Basic ${V}"}`, [V]],
    ['#577', `{"a":"Cookie\\r\\u003a Basic ${V}"}`, [V]],
    ['#577', `Cookie\r: Basic ${V}`, [V]],
    ['#577', `Cookie\r\n: Basic ${V}`, [V]],
    ['#577', `Cookie\r\n= Basic ${V}`, [V]],
    ['#581', `{"Cookie\t":"Basic ${V}"}`, [V]],
    ['#581', `{"Cookie\\t":"Basic ${V}"}`, [V]],
    ['#581', `{"Cookie\\\\t":"Basic ${V}"}`, [V]],
    ['#581', `{"Cookie\\u0009":"Basic ${V}"}`, [V]],
    ['#581', `{"authorization\\t":"Basic ${V}"}`, [V]],
    ['#581', `{"Cookie \\t ":"Basic ${V}"}`, [V]],
    ['#581', `{"token\\t":{"a":"${V}"}}`, [V]],
    ['#581', `{"token\\t":["${V}"]}`, [V]],
    ['#581', `{"\\ttoken":"${V}"}`, [V]],
    ['#581', `{"token\\r\\n":"${V}"}`, [V]],
    ['#581', `{"token\\b\\f":"${V}"}`, [V]],
    ['#581', `{"token\\/":"${V}"}`, [V]],
    ['#583', `{"a":"x sid\\t=${V}"}`, [V]],
    ['#583', `{"a":"x token\\u003a${V}"}`, [V]],
    ['#583', `x sid\\u003d ${V}`, [V]],
    ['#584', `q=a%20Cookie%3A%20Basic%20${V}`, [V]],
    ['#584', `q=a+Cookie%3A+Basic+${V}`, [V]],
    ['#585', `{"tok\\u0065n":"${V}"}`, [V]],
    ['#585', `{"p\\u0061ssword":"${V}"}`, [V]],
    ['#586', `{"token" \t: "${V}"}`, [V]],
    ['#586', `{"token":\t"${V}"}`, [V]],
    ['#586', `{"token"\n:\r"${V}"}`, [V]],
    ['#587', `{"api\\\\key":"${V}"}`, [V]],
    ['#587', `{"api\\/key":"${V}"}`, [V]],
    ['#587', `{"x\\\\token":"${V}"}`, [V]],
    ['#587', `{"token\\"":"${V}"}`, [V]],
    ['#588', `x "token":tokentoken\t${V}`, [V]],
    ['#588', `x "token":tokentoken\\t${V}`, [V]],
    ['#592', `1Cookie: Basic ${V}`, [V]],
    ['#592', `XCookie: Basic ${V}`, [V]],
    ['#592', `my_cookie: Basic ${V}`, [V]],
    ['#592', `_Authorization: Basic ${V}`, [V]],
    ['#595', `{"token":{\\"token\\":\\"a}${V}\\"}`, [V]],
    ['#595', `{"token\\t":{\\"password\\":\\"a} ${V} more\\"}`, [V]],
    ['#595', `{"Cookie\\u0009":[\\"auth\\":\\"a]${V}\\"]`, [V]],
    // The la4 regression: a hidden value's closing quote must not take the next key's name.
    ['la4', `{"token":"v"\\"token\\":\\"${V}\\"}`, [V]],
    ['la4', `{"token":"v"\\"password\\":\\"${V} more\\"}`, [V]],
    ['la4', `{"a":"v"\\"token\\":\\"${V}\\"}`, [V]],
    ['la4', `{"token":1"\\"token\\":\\"${V}\\"}`, [V]],
    ['la4', `{"token":"v""token":"${V}"}`, [V]],
    ['la4', `"token":aCookie : ${V}`, [V]],
    ['la4', `"token":aCookie: ${V}`, [V]],
    // Shapes the probes found while building the normalizer (tok4, fuzz2, fuzz3).
    ['probe', `\\"Cookie\\":"auth":${V}`, [V]],
    ['probe', `"token\\t":x-api-key = ${V}\nnext`, [V]],
    ['probe', `"Cookie :": {\n "z": "${V}"\n}`, [V]],
    ['probe', `", Authorization:\\t": {\n "z": "${V}"\n}`, [V]],
    ['probe', `", Authorization:\t": {\n "z": "${V}"\n}`, [V]],
    ['probe', `[token\n\\":token\\": ${V}a`, [V]],
    ['probe', `x y"token\\t":\\nx-api-key: ${V}\\n"pass\\u0009word":{"a":"${V}"}`, [V]],
    [
      'probe',
      `"Cookie\\u0009\\\\\\":\\"Cookie = ${V}:\\"1\\"\\"\\\\\\"pass\\u0009word\\\\\\": ${V}"x y\\\\`,
      [V],
    ],
    [
      'probe',
      `\\"Cookie\\u0009\\":[\\\\x-api-key : ${V}\\\\"x y"\\""pass\\u0009word": ["${V}"]a`,
      [V],
    ],
    [
      'probe',
      `\\\\\\"Cookie\\\\\\":\n\\"password \\":\\t${V}\\n\\\\\\"pass\\u0009word\\\\\\": {\\\\\\"a\\\\\\":\\\\\\"${V}\\\\\\"}, x-api-key\\r: ${V}"]\n`,
      [V],
    ],
    ['probe', `\\"tok\\ten\\":\\"token\\"tokenax-api-key = ${V}token\\nv\\":token": ${V}\\"`, [V]],
  ])('%s: %j hides its secret at levels 0-3 and pretty-printed', (_issue, text, secrets) => {
    expect(failures(text, secrets)).toEqual([])
  })

  it('cuts the original characters, so an escaped key keeps its spelling', () => {
    expect(redactSecrets(`{"tok\\u0065n":"${V}"}`)).toBe(`{"tok\\u0065n":"${REDACTED}"}`)
    expect(redactSecrets(`{"a":"Cookie\\u003a Basic ${V}"}`)).toBe(
      `{"a":"Cookie\\u003a ${REDACTED}"}`,
    )
    expect(redactSecrets(`{"Cookie\\t":"Basic ${V}"}`)).toBe(`{"Cookie\\t":"${REDACTED}"}`)
    expect(redactSecrets(JSON.stringify({ log: `{"tok\\u0065n":"${V}","next":"keep"}` }))).toBe(
      JSON.stringify({ log: `{"tok\\u0065n":"${REDACTED}","next":"keep"}` }),
    )
  })

  it('reads a `\\u` not followed by four hex digits as written', () => {
    expect(redactSecrets(`C:\\users token: ${V}`)).toBe(`C:\\users token: ${REDACTED}`)
    expect(redactSecrets(`{"a":"C:\\\\users\\\\x token: ${V}"}`)).toBe(
      `{"a":"C:\\\\users\\\\x token: ${REDACTED}"}`,
    )
  })

  it('keeps the tail of a percent-written hex run when the tail names something', () => {
    const run = percent(DIGITS40)
    const marker = encodeURIComponent(REDACTED)
    expect(redactSecrets(`q=${run}-token=${V}`)).toBe(`q=${marker}-token=${REDACTED}`)
    expect(redactSecrets(`q=${run}_password`)).toBe(`q=${marker}_password`)
  })

  it('keeps the keys after a hidden value', () => {
    const doc = JSON.stringify({ log: JSON.stringify({ token: 'v"x', next: 'keep', n: 1 }) })
    const out = redactSecrets(doc)
    expect(JSON.parse(JSON.parse(out).log as string)).toEqual({
      token: REDACTED,
      next: 'keep',
      n: 1,
    })
  })

  // Review of #596: an escaped key in prose, its value pretty-printed or on the next line.
  it.each([
    `request body {\n  "pass\\u0077ord": {\n    "v": "${V}"\n  },\n  "next": "keep"\n}`,
    `request body {\n  "Cookie\\t": {\n    "v": "${V}"\n  },\n  "next": "keep"\n}`,
    `request body {\n  "tok\\u0065n": [\n    "${V}",\n    "x"\n  ],\n  "next": "keep"\n}`,
    `body={\n  "pass\\u0077ord": {\n    "v": "${V}"\n  }\n}`,
    `body: {"tok\\u0065n":\n"${V}"}`,
    `x "pass\\u0077ord":\n  "${V}"`,
  ])('hides the multi-line value of the escaped key in %j', (text) => {
    expect(failures(text, [V])).toEqual([])
  })

  // #613: a JSON string holding JSON that does not parse is read as prose, not as a document.
  it.each([
    `{"log":"{\\"token\\": \\"${V}\\", oops"}`,
    `{"log":"{\\"password\\":\\"${V}\\",}"}`,
    `{"log":"{\\"token\\": ${V}}"}`,
    `{"log":"{\\"api_key\\":\\"${V}"}`,
    `{"log":"[{\\"secret\\":\\"${V}\\"]"}`,
    `{"log":"{'token': '${V}'}"}`,
    `{"log":"{\\"tok\\\\u0065n\\":\\"${V}\\",,}"}`,
  ])('hides a credential in a JSON string holding malformed JSON: %j', (text) => {
    // The row is what it says: a valid document whose string holds the secret in invalid JSON.
    const inner = (JSON.parse(text) as { readonly log: string }).log
    expect(inner).toContain(V)
    expect(() => JSON.parse(inner) as unknown).toThrow()
    expect(failures(text, [V])).toEqual([])
  })

  it('hides a value after an escaped tab whole, leaving no stray bracket', () => {
    const out = redactSecrets(`{"a":"password:\\t${V}"}`)
    expect((JSON.parse(out) as { readonly a: string }).a).toMatch(/^password:\t?\[redacted\]$/)
  })

  it('hides an escaped x-api-key header value to the line end', () => {
    expect(redactSecrets(`X-Api-Key\\u003a ${V} tail${V}\nnext`)).toBe(
      `X-Api-Key\\u003a ${REDACTED}\nnext`,
    )
  })

  // tok4 seeds 5, 6 and 8: a header value ends at an escaped quote, and a name after it is read as
  // a key; the review of #596 wrote each with non-ASCII and punctuation-only secrets as well.
  // Seed 5's first three and seed 8 put the secret under a name split by whitespace
  // (`pass\u0009word`), out of scope (see the top of redact.ts): there only main's passes hide it.
  it.each(
    [
      `\\"password \\":\\"x y\\"\\\\\\"v\\"\\n\\\\\\"tok\\ten\\\\\\":aAuthorization = $V\\t\\\\\\":token\\\\\\":{\\\\\\"a\\\\\\":\\\\\\"$V\\\\\\"}\n`,
      `\\\\\\"Cookie\\u0009\\\\\\"::}\\\\Cookie= $V\\""token"\\\\"password \\":{\\"a\\":\\"$V\\"}\\\\], `,
      `\\\\\\"Cookie\\\\\\":\\tAuthorization : $V""pass\\u0009word": ["$V"]{\\t`,
      `{, \\\\\\"Cookie\\u0009":\\nx-api-key = $V"\\\\\\"pass\\u0009word\\\\\\":\\\\\\"$V\\\\\\"\\\\{\n`,
      `\\\\\\"v\\\\\\"\\\\\\\\"Cookie\\\\\\": x-api-key= $V\\"\\"pass\\u0009word\\": {\\"a\\":\\"$V\\"}\\n`,
      `token"\\"Cookie\\":Authorization : $V\\":token\\":\\"1\\"a"pass\\u0009word":\\t$V`,
    ].flatMap((shape) =>
      [V, 'Секрет', '~!@^*()', 'üñí', '日本語パス'].map((secret) => [
        shape.split('$V').join(secret),
        secret,
      ]),
    ),
  )('hides what main hides in %j (secret %j)', (text, secret) => {
    expect(redactSecrets(text)).not.toContain(secret)
  })

  // Review of #596: a hex run main hides whole once it is read as written, and values main hides
  // whatever characters they hold.
  it.each([
    [`q=%30${HEX_TAIL}MyS3cretToken`, 'MyS3cretToken'],
    [`%30${HEX_TAIL}${V}id`, V],
    [`{"url":"/cb?state=%30${HEX_TAIL}MyS3cretToken"}`, 'MyS3cretToken'],
    [`GET /cb?state=%30${HEX_TAIL}MyS3cretToken HTTP/1.1`, 'MyS3cretToken'],
    ['key\\u003dsecret Пароль2024', 'Пароль'],
    ['key\\u003dsecret p@$$w0rd!', '@$$'],
    ['{"msg":"api\\u005fkey\\u003dsecret Пароль2024"}', 'Пароль'],
    ['note: key\\u003dpassword Пароль2024', 'Пароль'],
    ['Cookie":Authorization":[Пароль2024', 'Пароль'],
    ['Cookie":Authorization":[p@$$w0rd!', '@$$'],
    ['x Cookie":Authorization":[Секрет y', 'Секрет'],
    // The review's fuzzer, minimized.
    ['{"":"СекретCookie%3DCookie="}', 'Секрет'],
    ['key\\u003dsecret Секрет', 'Секрет'],
    ['{"":"Секрет\\\\dx-api-key= ["}', 'Секрет'],
    ['{"":"Секретx-api-key\\u003dsecret="}', 'Секрет'],
    ['{"":"СекретAuthorization-:{"}', 'Секрет'],
    // Review of 08db8ce: a name glued after a container whose deeper string holds a bracket.
    ['password: [\\"]\\"]token W9xLp', 'W9xLp'],
    ['{"log":"password: [\\"]\\"]token W9xLp"}', 'W9xLp'],
    ['password: {\\"a\\":\\"}\\"}token W9xLp', 'W9xLp'],
    ['pwd = [\\"]\\"]secret W9xLp end', 'W9xLp'],
    ['password: [\\"]\\"]Cookie W9xLp', 'W9xLp'],
    ['password: [\\"]\\"]token is W9xLp', 'W9xLp'],
  ])('hides what main hides in %j', (text, secret) => {
    expect(redactSecrets(text)).not.toContain(secret)
  })

  it.each([
    'password: [\\"]\\"]token W9xLp',
    'password: {\\"a\\":\\"}\\"}token W9xLp',
    `{"token":{\\"token\\":\\"a}${V}\\"}`,
    `{"Cookie\\u0009":[\\"auth\\":\\"a]${V}\\"]`,
  ])('runs the passes of 0.51.1 unchanged on a container holding deeper strings: %j', (text) => {
    expect(redactPatterns(text)).toBe(redactSecrets051(text))
  })

  const escapedKey = '{"log":"{\\"my\\\\u005ftoken \\":\\"S3CRETv\\"}"}'
  it.each([
    // #581: a quoted key spelled with an escape, a space before its closing quote.
    escapedKey,
    '{"log":"{\\"client\\\\u005fsecret \\":\\"S3CRETv\\"}"}',
    '{"log":"{\\"acce\\\\u0073s_token \\":\\"S3CRETv\\"}"}',
    '{"log":"{\\"cli\\\\u0065nt_secret \\":\\"S3CRETv\\"}"}',
    JSON.stringify({ a: escapedKey }),
    'log {\\"ac\\u0063ess_token \\":\\"S3CRETv\\"}',
    // #583: an encoded separator after a space.
    'token %3A S3CRETv',
    'api_key %3D S3CRETv',
    'msg token %3A S3CRETv',
    // #577: x-api-key with a CR before its colon reads to the end of the line, as Cookie does.
    'X-Api-Key\r: Basic S3CRETv',
    'x-api-key\t\r: a b S3CRETv',
    'x-api-key\u000b: Basic S3CRETv',
    'x-api-key\f: Basic S3CRETv',
    'x-api-key\u00a0: Basic S3CRETv',
    'x-api-key\u2028: Basic S3CRETv',
    'x-api-key         : Basic S3CRETv',
    'x-api-key\t\t\t\t\t\t\t\t\t= Basic S3CRETv',
    '{"log":"x-api-key         : Basic S3CRETv"}',
    'x x-api-key:\nS3CRETv y',
    'x-api-key:\r\nS3CRETv',
    'x x-api-key:\n S3CRETv y',
    'x-api-key=\nBasic S3CRETv',
    'X-Api-Key \u000b: Basic S3CRETv',
    // A line break after the separator is a gap.
    'token:\r\nS3CRETv',
    'token =\nS3CRETv',
  ])('hides a value the normalizer reads in %j', (text) => {
    expect(redactSecrets(text)).not.toContain('S3CRETv')
  })

  it(
    'never keeps a secret 0.51.1 hides, whose passes it runs unchanged',
    () => {
      // Fixed-seed texts from credential names, escapes and separators around a secret of any
      // characters; a frozen copy of 0.51.1's redactor is the oracle, and `redactPatterns` (the
      // passes the result never hides less than) must equal it, plain and percent-encoded.
      const pieces = [
        'token',
        'password',
        'Cookie',
        'Authorization',
        'x-api-key',
        'api_key',
        'sid',
        'secret',
        'pass\\u0077ord',
        'tok\\u0065n',
        'Bearer ',
        'Basic ',
        'code',
        ':',
        '=',
        ': ',
        '"',
        "'",
        '\\"',
        '\\\\\\"',
        '\\',
        '\\t',
        '\\n',
        '\\u003a',
        '\\u003d',
        '%3A',
        '%3D',
        '%22',
        '%20',
        '+',
        '&',
        '?',
        '/',
        '://',
        '@',
        ' ',
        '\n',
        '\t',
        '{',
        '}',
        '[',
        ']',
        ',',
        'a',
        'value=',
        '<input name="password" ',
        '>',
        REDACTED,
        `c0ffee${HEX_TAIL}`,
        '%30%31%32',
        '$S',
        '$S',
      ]
      const secrets = [V, 'Секрет', '日本語パス', 'p@$$w0rd!', '~!@^*()']
      let seed = 133
      const rand = (n: number): number => {
        seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff
        return Math.floor((seed / 0x7fffffff) * n)
      }
      const count = (text: string, secret: string): number => text.split(secret).length - 1
      const kept: string[] = []
      const drifted: string[] = []
      for (let doc = 0; doc < 3000; doc += 1) {
        const secret = secrets[rand(secrets.length)] ?? V
        const raw = Array.from({ length: 2 + rand(14) }, () => pieces[rand(pieces.length)])
          .join('')
          .split('$S')
          .join(secret)
        const text = rand(3) === 0 ? JSON.stringify({ log: raw }) : raw
        if (count(redactSecrets(text), secret) > count(redactSecrets051(text), secret))
          kept.push(text)
        for (const form of [text, encodeURIComponent(text)]) {
          if (redactPatterns(form) !== redactSecrets051(form)) drifted.push(form)
        }
      }
      expect(kept.slice(0, 3)).toEqual([])
      expect(drifted.slice(0, 3)).toEqual([])
    },
    GENERATED_TEST_TIMEOUT_MS,
  )

  // Where the normalized reading still shows what main's passes hide, that part becomes a marker.
  it('never leaves a backslash escaping a marker it adds', () => {
    const out = redactSecrets(`api_keyBasic \\u003aAuthorizationapi_key${V}%22`)
    expect(out).not.toContain(V)
    expect(out).not.toMatch(/\\(?:\[|%5B)/)
  })

  it('keeps a JSON document valid where a marker it adds would break it', () => {
    const out = redactSecrets(`{"Cookie": "Cookie: ${V}", "a": 1}`)
    expect(out).not.toContain(V)
    expect(() => JSON.parse(out) as unknown).not.toThrow()
  })

  it('keeps multi-byte characters beside a value it hides in an encoded run', () => {
    const kept = '%C3%A9%E6%97%A5%F0%9F%98%80'
    const out = redactSecrets(`q=%7B%22note%22%3A%22${kept}%22%2C%22token%22%3A%22${V}%22%7D`)
    expect(out).not.toContain(V)
    expect(out).toContain(`%22note%22%3A%22${kept}%22`)
  })

  it(
    'hides a generated secret under combined escape shapes in scope at random depth, keeping JSON valid',
    () => {
      // Fixed-seed texts: a credential name (up to two letters as `\u00XX` escapes), a gap of up
      // to two whitespace units and a separator, each written raw, as JSON escapes or %-encoded,
      // in each context the normalizer reads. Up to three such shapes go on one text, which is
      // then nested up to two levels deeper (JSON strings, prose in one, a %-encoded query value)
      // before `failures` nests it up to three more (#613).
      let seed = 596
      const rand = (n: number): number => {
        seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff
        return Math.floor((seed / 0x7fffffff) * n)
      }
      const pick = (items: readonly string[]): string => items[rand(items.length)] ?? ''
      const unicode = (ch: string): string => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
      const names = ['token', 'password', 'api_key', 'secret', 'sid', 'access_token', 'auth']
      const headers = [
        'Cookie',
        'Authorization',
        'XCookie',
        'my_cookie',
        '_Authorization',
        '1Cookie',
      ]
      const spell = (name: string): string => {
        const letters = Array.from(name)
        for (let escapes = rand(3); escapes > 0; escapes -= 1) {
          const at = rand(letters.length)
          letters[at] = unicode(name.charAt(at))
        }
        return letters.join('')
      }
      const gapUnits = [' ', '\\t', '\\u0009', '\\r', '\\u0020', ' \\n']
      const space = (): string => Array.from({ length: rand(3) }, () => pick(gapUnits)).join('')
      const sep = (ch: string): string =>
        pick([
          ch,
          unicode(ch),
          `\\u${unicode(ch).slice(2).toUpperCase()}`,
          `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
        ])
      const quote = (): string => pick(['"', "'"])
      const shapes: readonly (() => string)[] = [
        () =>
          `{"a":1,"${spell(pick(names))}${pick(['', '\\t', ' ', '\\u0009', '\\n'])}"${pick(['', ' ', '\t', '\n '])}:${pick(['', ' ', '\t'])}"${V}","b":2}`,
        () => `{"a":"x ${spell(pick(names))}${space()}${sep(pick([':', '=']))}${space()}${V} y"}`,
        () => `{"a":"${pick(['', 'x\\n'])}${pick(headers)}${space()}${sep(':')} Basic ${V}"}`,
        () => `${pick(headers)}${pick(['', '\r', ' '])}: Basic ${V}`,
        () => {
          const gap = pick(['%20', '+'])
          return `q=a${gap}${pick(headers)}%3A${gap}Basic${gap}${V}`
        },
        () => `a=1&${pick(['api%2Bkey', 'api+key', 'token', 'passcode', 'device_code'])}=${V}&b=2`,
        () => {
          const q = quote()
          const v = quote()
          return `<input name=${q}${pick(names)}${q}${pick([' ', '\n', '\t'])}${pick(['value', 'content'])}=${v}${V}${v}>`
        },
        () => `${pick(['postgres', 'scheme', 'https'])}://user:${V}@host/x`,
        () => `postgres%3A%2F%2Fuser%3A${V}%40host`,
      ]
      const shape = (): string => shapes[rand(shapes.length)]?.() ?? ''
      const joiners = [' ', '\n', ' | ', '\\n', ', ']
      const wrappers: readonly ((text: string) => string)[] = [
        (text) => JSON.stringify({ log: text }),
        (text) => `{"a":"x ${JSON.stringify(text).slice(1, -1)} y","n":1}`,
        (text) => `[${JSON.stringify(text)},"z"]`,
        (text) => `log: ${JSON.stringify(text)}`,
        // Text encoded twice (`%2522`) or an escape split across encodings is out of scope.
        (text) => (/[%\\]/.test(text) ? text : `q=${encodeURIComponent(text)}&x=1`),
      ]
      const MAX_EXTRA_SHAPES = 2
      const MAX_DEPTH = 2
      const bad: string[] = []
      for (let doc = 0; doc < 1500; doc += 1) {
        let text = shape()
        for (let more = rand(MAX_EXTRA_SHAPES + 1); more > 0; more -= 1) {
          text += pick(joiners) + shape()
        }
        for (let depth = rand(MAX_DEPTH + 1); depth > 0; depth -= 1) {
          text = wrappers[rand(wrappers.length)]?.(text) ?? text
        }
        bad.push(...failures(text, [V]))
      }
      expect(bad.slice(0, 5)).toEqual([])
    },
    GENERATED_TEST_TIMEOUT_MS,
  )
})

describe('redactSecrets — a credential header written as a [name, value] tuple', () => {
  const S = 'S3CRET'
  const parses = (text: string): boolean => {
    try {
      JSON.parse(text)
      return true
    } catch {
      return false
    }
  }
  /** Redacts `text`, asserting the secret is gone and a JSON document stays one. */
  const expectHidden = (text: string): string => {
    const out = redactSecrets(text)
    expect(out).not.toContain(S)
    if (parses(text)) expect(parses(out), out).toBe(true)
    return out
  }

  it.each([
    ['[["x-api-key","S3CRET"]]', `[["x-api-key","${REDACTED}"]]`],
    [
      '[[ "x-api-key" , "S3CRET" ], ["accept","json"]]',
      `[[ "x-api-key" , "${REDACTED}" ], ["accept","json"]]`,
    ],
    ['headers: [["X-Api-Key","S3CRET"]]', `headers: [["X-Api-Key","${REDACTED}"]]`],
    ["[['x-api-key','S3CRET']]", `[['x-api-key','${REDACTED}']]`],
    ["headers: [[ 'X-API-KEY' ,\t'S3CRET' ]]", `headers: [[ 'X-API-KEY' ,\t'${REDACTED}' ]]`],
    ['[["COOKIE","S3CRET"]]', `[["COOKIE","${REDACTED}"]]`],
    ['[["x-auth-token","S3CRET"]]', `[["x-auth-token","${REDACTED}"]]`],
    [
      '[["accept","json"],["X-Csrf-Token","S3CRET"],["content-type","text/plain"]]',
      `[["accept","json"],["X-Csrf-Token","${REDACTED}"],["content-type","text/plain"]]`,
    ],
    [
      '[["x-api-key","S3CRET"],["accept","json"],["Session-Id","S3CRET"]]',
      `[["x-api-key","${REDACTED}"],["accept","json"],["Session-Id","${REDACTED}"]]`,
    ],
  ])('hides the value of a credential tuple in %j', (text, expected) => {
    expect(expectHidden(text)).toBe(expected)
  })

  it.each([
    ['[["Authorization","Bearer S3CRET"]]', `[["Authorization","${REDACTED}"]]`],
    ['{"headers":[["cookie","sid=S3CRET"]]}', `{"headers":[["cookie","${REDACTED}"]]}`],
    ["[['Authorization','Basic S3CRET']]", `[['Authorization','${REDACTED}']]`],
  ])('hides a value another pass hid in part as one marker: %j', (text, expected) => {
    expect(expectHidden(text)).toBe(expected)
  })

  it.each([
    // An earlier pass hides the name's closing quote, so the result is no tuple any more.
    "[['token:','Basic S3CRET']]",
    // A stray quote inside the value: what comes before it is hidden.
    "[['x-api-key','S3CRET'x']]",
    JSON.stringify({ log: "[['x-api-key','S3CRET" }),
    JSON.stringify({ log: '[["x-api-key","S3CRET' }),
  ])('hides the value of a tuple the result no longer shows whole: %j', (text) => {
    expectHidden(text)
  })

  it.each([
    JSON.stringify([['x-api-key', S]], null, 2),
    JSON.stringify({ method: 'GET', headers: [['x-api-key', S]] }),
    JSON.stringify({
      headers: [
        ['accept', 'json'],
        ['X-Api-Key', S],
        ['x-trace', '1'],
      ],
    }),
    formatConsoleArgs(['fetch', '/api', { headers: [['x-api-key', S]] }]),
    '[["x-api-key","S3\\"CRET"]]',
    "[['x-api-key','S3\\'CRET']]",
    '[["x-api-key","S3CRET',
    "[['x-api-key','S3CRET",
    '[["x-api-key","S3CRET\nnext line"]]',
  ])('hides the value of a credential tuple in %j, keeping JSON valid', (text) => {
    expectHidden(text)
  })

  it.each([
    JSON.stringify({ body: JSON.stringify([['x-api-key', S]]) }),
    JSON.stringify({ body: JSON.stringify({ headers: [['x-api-key', S]] }) }),
    JSON.stringify({ outer: JSON.stringify({ inner: JSON.stringify([['X-Api-Key', S]]) }) }),
    JSON.stringify({ body: JSON.stringify([['x-api-key', S]], null, 2) }),
    JSON.stringify({ log: "headers: [['x-api-key','S3CRET']]" }),
    JSON.stringify({ body: `payload ${JSON.stringify([['x-api-key', S]])}` }),
  ])('hides a credential tuple at any JSON escape level: %j', (text) => {
    expectHidden(text)
  })

  it('keeps the quotes of a tuple nested one level down', () => {
    expect(redactSecrets('{"b":"[[\\"x-api-key\\",\\"S3CRET\\"]]"}')).toBe(
      `{"b":"[[\\"x-api-key\\",\\"${REDACTED}\\"]]"}`,
    )
  })

  it.each([
    '[["accept","json"]]',
    "[['accept','json']]",
    '[["content-type","application/json"],["x-trace","abc"]]',
    'headers: [["Accept-Language","en"]]',
  ])('leaves a tuple with no credential name alone: %j', (text) => {
    expect(redactSecrets(text)).toBe(text)
  })

  it.each(['[["x-api-key",""]]', "[['x-api-key','']]", '{"b":"[[\\"x-api-key\\",\\"\\"]]"}'])(
    'leaves an empty credential value empty: %j',
    (text) => {
      expect(redactSecrets(text)).toBe(text)
    },
  )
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
  // at two sizes in CPU time instead, the sizes alternating so load hits both alike: 8x the input
  // costs ~8x when linear and ~64x when quadratic (the old regexes took 19-40 s at 200,000
  // characters). The fastest of SAMPLES runs drops GC pauses, and a large run under FLOOR_MS
  // passes outright, below timer noise.
  const SMALL = 8000
  const LARGE = 64_000
  const MAX_GROWTH = 24
  const FLOOR_MS = 20
  const SAMPLES = 7
  const MICROS_PER_MS = 1000
  // Vitest's 5 s default is wall time; the slowest shapes take 1.5 s alone, so load would trip it.
  const TEST_TIMEOUT_MS = 60_000

  /** An odd whole repeat count near `count`, for shapes whose result flips on its parity. */
  const odd = (count: number): number => 2 * Math.floor(count / 2) + 1

  /** CPU milliseconds `run` consumed: unlike wall time, a preemption by other processes is not counted. */
  function cpuMs(run: () => void): number {
    const before = process.cpuUsage()
    run()
    const used = process.cpuUsage(before)
    return (used.user + used.system) / MICROS_PER_MS
  }

  /**
   * Fastest of SAMPLES timed runs of each input, after one warm-up each. The two inputs alternate
   * within the loop and are measured in CPU time, so load on the machine inflates neither size.
   */
  function fastestMs(small: string, large: string): readonly [number, number] {
    redactSecrets(small)
    redactSecrets(large)
    let bestSmall = Number.POSITIVE_INFINITY
    let bestLarge = Number.POSITIVE_INFINITY
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      bestSmall = Math.min(
        bestSmall,
        cpuMs(() => redactSecrets(small)),
      )
      bestLarge = Math.min(
        bestLarge,
        cpuMs(() => redactSecrets(large)),
      )
    }
    return [bestSmall, bestLarge]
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
    ['unclosed double-quoted value', (n) => `<a name="token" value="${'a'.repeat(n)}`],
    ['unclosed single-quoted value', (n) => `<a name="token" value='${'a'.repeat(n)}`],
    ['unclosed value lines', (n) => `<a name="token" ${'value="a\n'.repeat(n / 9)}`],
    ['unclosed single-quoted value lines', (n) => `<a name="token" ${"value='a\n".repeat(n / 9)}`],
    [
      'single-quoted values in JSON strings',
      (n) => `{"a":"<a name='token' ${'value=\'x\\",'.repeat(n / 11)}`,
    ],
    [
      'backslashes before a single-quoted value stop',
      (n) => `<a name='token' value='${'\\'.repeat(n)}"`,
    ],
    [
      'backslash runs in an unclosed value',
      (n) => `<a name='token' value='${'\\\\a'.repeat(n / 3)}`,
    ],
    ['JSON gaps after value=', (n) => `<a name='token' ${'value=","n":1,"'.repeat(n / 15)}`],
    ['JSON gaps in many tags', (n) => `[${`"<a name='token' value=",`.repeat(n / 25)}`],
    ['spaces after value=', (n) => `<a name='token' value="${' '.repeat(n)}`],
    [
      'quotes in single-quoted values, bare tag',
      (n) => `<a name="token" ${'value=\'"'.repeat(n / 8)}`,
    ],
    ['JSON-like starts, bare tag', (n) => `<a name="token" ${'value=",a" '.repeat(n / 11)}`],
    ['JSON gap attributes', (n) => `<a name='token' ${'x=",1,"'.repeat(n / 7)}value='a"`],
    ['JSON gap attributes, then a word', (n) => `<a name='token' ${'x=",1,"'.repeat(n / 7)}x="a"`],
    ['unclosed JSON gap attribute', (n) => `<a name='token' x="${',1'.repeat(n / 2)}`],
    ['long JSON gap attribute', (n) => `<a name='token' x="${', true'.repeat(n / 6)}"`],
    ['double-quoted attributes', (n) => `<a name='token' ${'class="x" '.repeat(n / 10)}`],
    [
      'gap attributes in many tags',
      (n) => `[${`"<a name='token' x=",1,"value='b",`.repeat(n / 30)}`,
    ],
    ['escaped quoted prose values', (n) => 'token: \\"'.repeat(n / 9)],
    ['credential words closing JSON keys', (n) => `{${'"token ":1,'.repeat(n / 11)}`],
    ['credential words closing array elements', (n) => `[${'"token ",'.repeat(n / 9)}`],
    ['credential word then a long JSON gap', (n) => `["token "${',1'.repeat(n / 2)}`],
    ['prose-only credential keys', (n) => `{${'"basid":1,'.repeat(n / 10)}`],
    ['quotes in a single-quoted prose value', (n) => `token: '${'a"'.repeat(n / 2)}`],
    ['JSON gaps in a single-quoted prose value', (n) => `token: '${'",1'.repeat(n / 3)}`],
    ['quotes in a bracketed prose value', (n) => `token: [${'"a",'.repeat(n / 4)}`],
    ['JSON gaps in a bracketed prose value', (n) => `token: [${'",1,'.repeat(n / 4)}`],
    ['single-quoted prose values in JSON strings', (n) => `[${`"token: 'a",`.repeat(n / 12)}`],
    // A JSON document is read as prose, then parsed; one that reading leaves invalid is read again
    // in its JSON strings. Whether the prose reading breaks these depends on the parity of the
    // repeat count (the last repeat pairs its quote with the closing one), so each takes an odd
    // count and every shape takes that second reading at both sizes.
    ['valid JSON: prose values in strings', (n) => `[${`"token: 'a",`.repeat(odd(n / 12))}1]`],
    [
      'valid JSON: credential words ending strings',
      (n) => `[${'"token:",1,'.repeat(odd(n / 11))}1]`,
    ],
    ['valid JSON: prose-only credential keys', (n) => `{${'"basid":1,'.repeat(n / 10)}"a":1}`],
    ['valid JSON: a long gap after a credential word', (n) => `["token:"${',1'.repeat(n / 2)}]`],
    // The prose reading merges each key with its value, so every string goes whole.
    [
      'valid JSON: keys merged with their values',
      (n) => `{${`"basid '":"x'",`.repeat(n / 16)}"a":1}`,
    ],
    ['valid JSON: bracketed credential values', (n) => `[${'{"basid":[1,2]},'.repeat(n / 16)}1]`],
    ['valid JSON: header lines', (n) => `[${'"cookie: a",\n'.repeat(n / 13)}1]`],
    ['valid JSON: tokens after a header', (n) => `["cookie: a"${',"b",1'.repeat(n / 6)}]`],
    ['headers after escapes', (n) => '\\ncookie: a\n'.repeat(n / 12)],
    ['escaped spaces after a header name', (n) => `cookie${'\\u0009'.repeat(n / 6)}`],
    ['header names and escaped tabs', (n) => 'cookie\\t'.repeat(n / 8)],
    ['a backslash run after a header name', (n) => `cookie${'\\'.repeat(n)}t`],
    ['header names and nested escaped tabs', (n) => 'cookie\\\\t'.repeat(n / 9)],
    ['headers after `\\u` escapes', (n) => '\\u000acookie: a\n'.repeat(n / 17)],
    ['`\\u` escapes before a header name', (n) => `${'\\u000a'.repeat(n / 6)}cookie`],
    ['header keys with values on later lines', (n) => `#${'"cookie: x": [\n1],\n'.repeat(n / 19)}`],
    [
      'a header key with an unclosed value',
      (n) => `#"cookie: x": [\n${'cookie: y\n'.repeat(n / 10)}`,
    ],
    ['header lines with blank lines after a quote', (n) => 'cookie: a" \n \n'.repeat(n / 14)],
    ['keys on a header line', (n) => `#cookie: ${'"a": [1], '.repeat(n / 10)}`],
    ['quotes and colons on a header line', (n) => `#cookie: ${'" :'.repeat(n / 3)}`],
    [
      'valid JSON: keys on a header line',
      (n) => `{"a":"cookie: x",${'"b":[1],'.repeat(n / 9)}"c":1}`,
    ],
    [
      'valid JSON: header keys with values on later lines',
      (n) => `{${'"\\ncookie: x": [\n1,\n2],\n'.repeat(n / 22)}"a":1}`,
    ],
    [
      'valid JSON: headers in a header key value',
      (n) => `{"\\ncookie: x": [\n${'"cookie: y",\n'.repeat(n / 13)}1]}`,
    ],
    ['valid JSON: long numbers', (n) => `[${`-1.${'2'.repeat(32)}E+5,`.repeat(n / 40)}1]`],
    ['valid JSON: one long number', (n) => `[${'1'.repeat(n)}]`],
    ['backslash runs before short words', (n) => '\\\\\\\\nAb1'.repeat(n / 8)],
    ['a backslash run before a short word', (n) => `${'\\'.repeat(n)}Ab1`],
    ['a backslash run before a hex run', (n) => `${'\\'.repeat(n)}f${'0'.repeat(40)}`],
    ['escapes before base64 runs', (n) => `\\n${'Ab1'.repeat(11)}`.repeat(n / 35)],
    ['escapes before hex runs', (n) => `\\t${'f'.repeat(40)}`.repeat(n / 42)],
    ['an escape before a long hex run', (n) => `\\n${'f'.repeat(n)}g`],
    ['a backslash run before an escaped hex run', (n) => `${'\\'.repeat(n)}n${'f'.repeat(40)}g`],
    ['url-encoded escapes before hex runs', (n) => `%5cr${'f'.repeat(40)}`.repeat(n / 44)],
    ['unicode escapes before hex runs', (n) => `\\u0020${'f'.repeat(40)}`.repeat(n / 46)],
    ['a unicode escape before a long hex run', (n) => `\\u0020${'f'.repeat(n)}g`],
    ['nested escapes before hex runs', (n) => `\\"\\\\n${'f'.repeat(40)} `.repeat(n / 47)],
    ['url-encoded nested escapes', (n) => `%5c%22%5c%5cn${'f'.repeat(40)}+`.repeat(n / 54)],
    ['hex runs with tails', (n) => `\\b${'f'.repeat(40)}-Ab+c==`.repeat(n / 50)],
    ['a hex run with a long tail', (n) => `\\f${'f'.repeat(40)}-${'Ab+'.repeat(n / 3)}`],
    ['form-encoded hex runs and pluses', (n) => `%22${'f'.repeat(40)}+-a+`.repeat(n / 49)],
    ['a long form-encoded hex run', (n) => `%22${'f'.repeat(n)}g+a`],
    ['a form-encoded hex run before pluses', (n) => `%22${'f'.repeat(40)}${'+'.repeat(n)}%3C`],
    [
      'form-encoded hex runs before plus runs',
      (n) => `%22${'f'.repeat(40)}${'+'.repeat(40)}%3C`.repeat(n / 86),
    ],
    ['encoded hex digits after escapes', (n) => `%5cn${'%66'.repeat(40)} `.repeat(n / 125)],
    ['an escape before long encoded hex digits', (n) => `%5cn${'%66'.repeat(n / 3)}g`],
    [
      'form-encoded hex runs with named tails',
      (n) => `%22${'f'.repeat(40)}+token+Ab`.repeat(n / 52),
    ],
    ['a form-encoded tail of escapes', (n) => `%22${'f'.repeat(40)}-${'%41+'.repeat(n / 4)}pass`],
    ['a long tail holding a name', (n) => `\\b${'f'.repeat(40)}+password-${'Ab+'.repeat(n / 3)}`],
    ['written hex digits before encoded ones', (n) => `%5cn${'f'.repeat(40)}%65_`.repeat(n / 48)],
    ['a backslash run before a quote', (n) => `${'\\'.repeat(n)}"`],
    [
      'a backslash run before a unicode-escaped hex run',
      (n) => `${'\\'.repeat(n)}u0020${'f'.repeat(40)}g`,
    ],
    [
      'an encoded backslash run before a hex run',
      (n) => `${'%5c'.repeat(n / 3)}n${'f'.repeat(40)}g`,
    ],
    [
      'an encoded backslash run before an escaped base64 run',
      (n) => `${'%5C'.repeat(n / 3)}%2F${'Ab1'.repeat(11)}`,
    ],
    ['an encoded backslash run before a short escaped run', (n) => `${'%5C'.repeat(n / 3)}%2Fab`],
    ['escapes before short runs', (n) => '%5C%2Fab'.repeat(n / 8)],
    ['escapes before base64 runs, url-encoded', (n) => `%5C%2F${'Ab1'.repeat(11)}`.repeat(n / 39)],
    ['a backslash run before a short escaped run', (n) => `${'\\'.repeat(n)}%2Fab`],
    ['encoded UTF-8 characters before short runs', (n) => '%F0%9F%98%80ab'.repeat(n / 14)],
    ['encoded UTF-8 lead bytes', (n) => '%F0%9F%98'.repeat(n / 9)],
    [
      'an encoded backslash run before a UTF-8 character and a short run',
      (n) => `${'%5C'.repeat(n / 3)}%E2%80%9Cab`,
    ],
    ['backslashes in a query value', (n) => `a=${'\\'.repeat(n)}"`],
    ['escaped quotes in a query value', (n) => 'a=b\\"'.repeat(n / 5)],
    ['url-encoded quotes', (n) => '%22a'.repeat(n / 4)],
    ['url-encoded quote runs', (n) => '%22 '.repeat(n / 4)],
    ['url-encoded credential JSON', (n) => '%7B%22token%22%3A%22c%22%7D'.repeat(n / 27)],
    ['form-encoded quote runs', (n) => '%22+'.repeat(n / 4)],
    ['form-encoded credential JSON', (n) => '%7B%22token%22%3A%22a+b%22%7D'.repeat(n / 29)],
    ['url-encoded quotes after stray %', (n) => 'a%%22'.repeat(n / 5)],
    ['stray % runs', (n) => '%'.repeat(n)],
    ['nested JSON with credentials', nestedCredentials],
    // The normalized pass (#596).
    ['escaped letters in names', (n) => 'tok\\u0065n=a '.repeat(n / 13)],
    ['escaped separators after names', (n) => 'token\\u003a'.repeat(n / 11)],
    ['unclosed quoted prose values', (n) => 'token: "a '.repeat(n / 10)],
    ['an unclosed quote after a name', (n) => `token: "${'a'.repeat(n)}`],
    ['gap-only quoted values', (n) => 'token: ","'.repeat(n / 10)],
    ['gap-only quoted values, escaped', (n) => 'token: \\",\\"'.repeat(n / 12)],
    ['quoted markers then words', (n) => '"[redacted]" a'.repeat(n / 14)],
    ['markers then tails', (n) => '[redacted]a'.repeat(n / 11)],
    ['header names', (n) => 'Cookie: '.repeat(n / 8)],
    ['header names, escaped', (n) => 'Cookie\\u003a '.repeat(n / 13)],
    ['url schemes', (n) => 'a://'.repeat(n / 4)],
    ['an authority of colons', (n) => `a://${'u:'.repeat(n / 2)}`],
    ['percent-encoded digits', (n) => '%30'.repeat(n / 3)],
    ['percent-encoded digit runs', (n) => `${'%30'.repeat(40)} `.repeat(n / 121)],
    ['html value attributes', (n) => `<a name="token" ${"value='".repeat(n / 7)}`],
    [
      'html tags in a JSON string',
      (n) => `["${'<a name=\\"token\\" value=\\"a\\">'.repeat(n / 32)}"]`,
    ],
    ['escaped JSON keys', (n) => `{${'"tok\\u0065n":1,'.repeat(n / 16)}"a":1}`],
    [
      'nested escaped JSON keys',
      (n) => JSON.stringify({ log: `{${'"tok\\u0065n":"a",'.repeat(n / 22)}"b":1}` }),
    ],
    ['nested quoted credential values', (n) => `{"log":"${'token: \\"a\\" '.repeat(n / 14)}"}`],
    // A name whose value is the next name, repeated (review of #596).
    ['repeated names after colons', (n) => 'token:'.repeat(n / 6)],
    ['repeated names after equals', (n) => 'token='.repeat(n / 6)],
    ['repeated short names', (n) => 'pwd:'.repeat(n / 4)],
    ['repeated names before escaped tabs', (n) => 'token:\\t'.repeat(n / 8)],
    ['repeated names before dashes', (n) => 'secret:x-'.repeat(n / 9)],
    ['repeated escaped names', (n) => 'tok\\u0065n:'.repeat(n / 11)],
    // The structure pass (#631 review).
    ['brackets that never close', (n) => '{ '.repeat(n / 2)],
    ['open brackets', (n) => '['.repeat(n)],
    ['JSON embedded in text', (n) => 'a ["token:","x"] '.repeat(n / 17)],
    [
      'chained names ending JSON strings',
      (n) => JSON.stringify(Array(Math.floor(n / 14)).fill('token: pwd:')),
    ],
    [
      'JSON in JSON strings',
      (n) => JSON.stringify(Array(Math.floor(n / 24)).fill('{"token":"a"}')),
    ],
    ['URL-encoded is chains', (n) => 'token%20is%20'.repeat(n / 13)],
    [
      'credential keys nested in each other',
      (n) => '{"token":'.repeat(n / 10) + '1' + '}'.repeat(n / 10),
    ],
    [
      'credential words nested in arrays',
      (n) => '["token:",'.repeat(n / 11) + '1' + ']'.repeat(n / 11),
    ],
    ['nested brackets holding no JSON', (n) => `z ${'[a'.repeat(n / 4)}${']'.repeat(n / 4)}`],
    ['brackets closed by the wrong kind', (n) => '['.repeat(n / 2) + '}'.repeat(n / 2)],
    ['escaped quotes in an open bracket', (n) => `["${'\\"'.repeat(n / 2)}`],
    ['JSON after open brackets', (n) => `${'[ '.repeat(n / 4)}${'["token:","x"] '.repeat(n / 30)}`],
    // Header tuples (`[name, value]`, fetch's array form of `headers`).
    ['credential header tuples', (n) => `[${'["x-api-key","a"],'.repeat(n / 18)}[]]`],
    ['single-quoted header tuples', (n) => `[${"['x-api-key','a'],".repeat(n / 18)}[]]`],
    ['escaped header tuples', (n) => `"[${'[\\"x-api-key\\",\\"a\\"],'.repeat(n / 22)}[]]"`],
    ['header tuples with no close', (n) => '["token","'.repeat(n / 10)],
    ['single-quoted header tuples with no close', (n) => "['token','".repeat(n / 10)],
    ['header tuples spread out', (n) => `[ ${'"token" , '.repeat(n / 11)}`],
  ])(
    '%s takes time linear in its length',
    (_label, make) => {
      const [small, large] = fastestMs(make(SMALL), make(LARGE))
      expect(large, `${SMALL} chars: ${small} ms, ${LARGE} chars: ${large} ms`).toBeLessThan(
        Math.max(FLOOR_MS, MAX_GROWTH * small),
      )
    },
    TEST_TIMEOUT_MS,
  )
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
