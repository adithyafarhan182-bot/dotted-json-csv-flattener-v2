# Dotted JSON CSV Flattener

![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/adithyafarhan182-bot/dotted-json-csv-flattener-v2/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/adithyafarhan182-bot/dotted-json-csv-flattener-v2/reward.svg)

Entry for the make.fun bounty
[Fastest Nested JSON Flattener to Dotted CSV](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce):
flatten a JSON array of nested objects into one dotted-column CSV table,
byte-exact, as fast as possible on Node.js 22 with the standard library only.

## How it works

`main.ts` (plain JavaScript, Node 22, standard library only) reads the single
`/input/<id>.in` file — honoring `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`
when set — and writes `/output/<id>.out`.

- One `JSON.parse`, then one recursive walk. Nested plain objects flatten
  into dotted column names (`user.name`, `a.b.c`); arrays stay whole as their
  compact JSON text; `null` is an empty cell that still names its column;
  an empty object names no column.
- Column names are interned in null-prototype maps (so `__proto__` and
  `constructor` are ordinary keys), with dotted names cached per prefix so
  repeated shapes reuse the same hashed strings.
- Columns sort in JavaScript's default UTF-16 order. Cells are CSV-escaped
  only when they hold a comma, quote, LF or CR (inner quotes doubled), lines
  end with LF, and sparse rows emit comma runs instead of wide filled arrays.

All five public examples from the bounty kit match the reference byte for
byte, including the practice test.

New to make.fun? Join with my referral: https://make.fun/r/mgwpv082
