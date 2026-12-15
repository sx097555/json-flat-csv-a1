# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/sx097555/json-flat-csv-a1/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/sx097555/json-flat-csv-a1/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Entry for the make.fun bounty [Fastest Nested JSON Flattener to Dotted CSV](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce).

`main.ts` (Node.js 22, standard library only) reads the one JSON file in
`/input`, flattens each row's nested plain objects into dot-joined column
names (arrays stay compact JSON text, `null` is an empty cell that still
names its column, `{}` names none), sorts the columns in JavaScript's
default string order, and writes the CSV table to `/output` with LF line
ends and quoting only where a field holds a comma, quote, LF or CR.

Speed: one native `JSON.parse`, then a single walk that interns every
dotted column name in a path trie (each distinct name is built and hashed
once, however many rows use it — dotted keys and nested paths that spell
the same column merge), records leaves in flat parallel arrays, sorts the
column names once, and joins each row exactly once. Sparse rows are built
by bridging comma gaps instead of filling a full-width array.
