#!/bin/bash
# Compiles the (lightly modified) umoria C++ sources to WebAssembly.
# Requirements (Ubuntu 24.04): clang-18, lld-18, wasi-libc, libc++-18-dev-wasm32,
# libc++abi-18-dev-wasm32, libclang-rt-18-dev-wasm32, binaryen (wasm-opt).
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
OBJ="$ROOT/build/obj"
mkdir -p "$OBJ"
cd "$ROOT/umoria/src"
for f in *.cpp; do
  o="$OBJ/${f%.cpp}.o"
  if [ ! -f "$o" ] || [ "$f" -nt "$o" ] || [ web_curses.h -nt "$o" ] || [ headers.h -nt "$o" ] || [ ui.h -nt "$o" ] || [ inventory.h -nt "$o" ]; then
    clang++ --target=wasm32-wasi -std=c++14 -Oz -fno-exceptions -Wno-deprecated-declarations -c "$f" -o "$o"
  fi
done
clang++ --target=wasm32-wasi -mexec-model=reactor -Oz -fno-exceptions "$OBJ"/*.o -o "$ROOT/build/umoria_raw.wasm" \
  -Wl,-z,stack-size=1048576 -Wl,--export=malloc
# Asyncify lets the C code block on keyboard input while the browser keeps running.
wasm-opt "$ROOT/build/umoria_raw.wasm" --asyncify \
  --pass-arg=asyncify-imports@env.js_getch,env.js_refresh,env.js_kbhit \
  -Oz -o "$ROOT/build/umoria.wasm"
ls -la "$ROOT/build/umoria.wasm"
