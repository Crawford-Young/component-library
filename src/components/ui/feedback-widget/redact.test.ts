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

  it.each(['page', 'q', 'sort', 'id', 'week', 'passenger', 'design', 'side', 'sidebar', 'signal'])(
    'keeps %s',
    (name) => {
      expect(isSensitiveParamName(name)).toBe(false)
    },
  )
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

  it('redacts a JSON string nested past the decode limit as a whole', () => {
    let text = JSON.stringify({ token: 'S3CRETVALUE' })
    for (let level = 0; level < 6; level += 1) text = JSON.stringify({ wrap: text })
    expect(redactSecrets(text)).not.toContain('S3CRETVALUE')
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

describe('redactSecrets — linear time', () => {
  const RUN = 200_000
  // Generous: each case takes a few ms when linear, and 19-40 s with the old quadratic regexes.
  const BUDGET_MS = 150

  it.each([
    ['word chars', 'a'.repeat(RUN)],
    ['hex', `${'f'.repeat(RUN)}g`],
    ['base64', 'Ab1'.repeat(RUN / 3)],
    ['dotted names', 'a.'.repeat(RUN / 2)],
    ['bracketed names', '[a]'.repeat(RUN / 3)],
    ['kebab-case', 'a-'.repeat(RUN / 2)],
    ['credential kebab', 'tok-'.repeat(RUN / 4)],
    ['jwt-like kebab', 'eyJ-'.repeat(RUN / 4)],
    ['chained pairs', 'a=b.'.repeat(RUN / 4)],
    ['open array after a key', `{"token": [${'a'.repeat(5000)}`],
    ['open array, long', `{"token": [${'a'.repeat(RUN)}`],
    ['unclosed string after a key', `{"token": "${'a'.repeat(RUN)}`],
    ['spaces after a credential word', `password${' '.repeat(RUN)}`],
    ['credential prose', 'password '.repeat(RUN / 9)],
    ['quotes', '"'.repeat(RUN)],
    ['keys', '"a":'.repeat(RUN / 4)],
    ['escaped strings', `"${'\\"'.repeat(RUN / 2)}"`],
  ])('%s finishes in linear time', (_label, input) => {
    const started = performance.now()
    redactSecrets(input)
    expect(performance.now() - started).toBeLessThan(BUDGET_MS)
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

  it('redacts only a window of the raw text, cut back to a token boundary', () => {
    // Window = 4 × 30 = 120 raw chars; it ends 7 chars into the hex, which is dropped whole so
    // no fragment too short to look secret is shown once the token value collapses.
    const hex = 'deadbeef'.repeat(5)
    const text = `{"token":"${'x'.repeat(100)}"} ${hex}`
    expect(redactAndTruncate(text, 30)).toBe(`{"token":"${REDACTED}"} … [truncated 40 chars]`)
  })

  it('keeps a whole token when the window ends right after it', () => {
    expect(redactAndTruncate('abcd efgh', 1)).toBe('a… [truncated 8 chars]')
  })

  it('cuts a window with no boundary nearby at the window edge', () => {
    expect(redactAndTruncate('a'.repeat(1000), 5)).toBe('aaaaa… [truncated 995 chars]')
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
})
