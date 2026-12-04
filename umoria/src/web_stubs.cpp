// GRAMORIA: exception stubs (the web build is compiled without exceptions)
#include <cstdlib>
#include <cstddef>
extern "C" void *__cxa_allocate_exception(size_t) { abort(); }
extern "C" void __cxa_throw(void *, void *, void (*)(void *)) { abort(); }
