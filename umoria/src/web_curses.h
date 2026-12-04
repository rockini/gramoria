// GRAMORIA: minimal in-memory curses emulation used by ui_io.cpp in the web build.
#pragma once
#include <cstring>
#include <cstdint>

#define WEB_IMPORT(name) __attribute__((import_module("env"), import_name(#name)))
extern "C" {
int js_getch(void) WEB_IMPORT(js_getch);
void js_refresh(void) WEB_IMPORT(js_refresh);
int js_kbhit(int microseconds) WEB_IMPORT(js_kbhit);
void js_bell(void) WEB_IMPORT(js_bell);
void js_flush(void) WEB_IMPORT(js_flush);
}

#ifndef ERR
#define ERR (-1)
#endif
#ifndef OK
#define OK 0
#endif
#define LINES 24
#define COLS 80

struct WebScreen {
    char ch[24][80];
    uint8_t attr[24][80];      // 1 = dungeon map tile
    int32_t icon[24][4];       // kind, a, b, column
    int cy, cx;
};
typedef WebScreen WINDOW;

extern "C" WebScreen web_scr;
extern bool web_map_mode;

static inline void web_clear_icon_from(int y, int x) {
    if (web_scr.icon[y][0] != 0 && web_scr.icon[y][3] >= x - 2) web_scr.icon[y][0] = 0;
}
static inline int move(int y, int x) {
    if (y < 0 || y >= 24 || x < 0 || x >= 80) return ERR;
    web_scr.cy = y; web_scr.cx = x; return OK;
}
static inline int clrtoeol();
static inline int addch(int c) {
    if (c == '\n') {
        clrtoeol();
        web_scr.cx = 0;
        if (web_scr.cy < 23) web_scr.cy++;
        return OK;
    }
    if (web_scr.cy < 0 || web_scr.cy >= 24 || web_scr.cx < 0 || web_scr.cx >= 80) return ERR;
    web_scr.ch[web_scr.cy][web_scr.cx] = (char) c;
    web_scr.attr[web_scr.cy][web_scr.cx] = web_map_mode ? 1 : 0;
    if (web_map_mode) web_clear_icon_from(web_scr.cy, web_scr.cx);
    web_scr.cx++;
    if (web_scr.cx >= 80) { web_scr.cx = 0; if (web_scr.cy < 23) web_scr.cy++; }
    return OK;
}
static inline int mvaddch(int y, int x, int c) { if (move(y, x) == ERR) return ERR; return addch(c); }
static inline int addstr(const char *s) { while (*s) { if (addch((unsigned char) *s++) == ERR) return ERR; } return OK; }
static inline int mvaddstr(int y, int x, const char *s) { if (move(y, x) == ERR) return ERR; return addstr(s); }
static inline int clrtoeol() {
    int y = web_scr.cy;
    for (int x = web_scr.cx; x < 80; x++) { web_scr.ch[y][x] = ' '; web_scr.attr[y][x] = 0; }
    web_clear_icon_from(y, web_scr.cx);
    return OK;
}
static inline int clrtobot() {
    clrtoeol();
    for (int y = web_scr.cy + 1; y < 24; y++) { memset(web_scr.ch[y], ' ', 80); memset(web_scr.attr[y], 0, 80); web_scr.icon[y][0] = 0; }
    return OK;
}
static inline int clear() {
    memset(web_scr.ch, ' ', sizeof(web_scr.ch)); memset(web_scr.attr, 0, sizeof(web_scr.attr)); memset(web_scr.icon, 0, sizeof(web_scr.icon));
    web_scr.cy = web_scr.cx = 0; return OK;
}
static inline int refresh() { js_refresh(); return OK; }
static inline int getch() { return js_getch(); }
#define getyx(w, y, x) ((y) = web_scr.cy, (x) = web_scr.cx)
