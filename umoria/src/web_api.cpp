// GRAMORIA: functions exported to the JavaScript front end (isometric renderer).
#include "headers.h"
#include "web_curses.h"

#define WEB_EXPORT(name) extern "C" __attribute__((export_name(#name)))

int web_store_id = -1;

// Asyncify data buffer: [start, end] header followed by the stack area.
static int32_t web_async_buf[2 + 65536];

WEB_EXPORT(web_async_data) int32_t *web_async_data() {
    web_async_buf[0] = (int32_t) (intptr_t) &web_async_buf[2];
    web_async_buf[1] = (int32_t) (intptr_t) &web_async_buf[2 + 65536];
    return web_async_buf;
}

WEB_EXPORT(web_screen) WebScreen *web_screen() {
    return &web_scr;
}

// Per tile info for the whole level, 4 int32 per tile:
// [0] symbol char shown by the original game | (feature_id << 8) | flags << 16
//     flags: 1 permanent light, 2 temporary light, 4 field mark, 8 lit room
// [1] treasure: category_id | sub_category_id << 8 | known flavour << 16 (0 if not shown)
// [2] monster: creature index + 1 (0 if none visible) | monster slot << 16
// [3] reserved
static int32_t web_map_buf[MAX_HEIGHT * MAX_WIDTH * 4];

// Flavour (random appearance) of potions, mushrooms, wands, staffs, rings and amulets:
// 1 + index of the name in the original, unshuffled table (the order of the GRAMORIA icon sheets).
struct WebFlavourTables {
    const char *colors[MAX_COLORS], *mushrooms[MAX_MUSHROOMS], *woods[MAX_WOODS], *metals[MAX_METALS], *rocks[MAX_ROCKS], *amulets[MAX_AMULETS];
    WebFlavourTables() {
        for (int i = 0; i < MAX_COLORS; i++) colors[i] = ::colors[i];
        for (int i = 0; i < MAX_MUSHROOMS; i++) mushrooms[i] = ::mushrooms[i];
        for (int i = 0; i < MAX_WOODS; i++) woods[i] = ::woods[i];
        for (int i = 0; i < MAX_METALS; i++) metals[i] = ::metals[i];
        for (int i = 0; i < MAX_ROCKS; i++) rocks[i] = ::rocks[i];
        for (int i = 0; i < MAX_AMULETS; i++) amulets[i] = ::amulets[i];
    }
};
static WebFlavourTables web_flavours;

static int webFind(const char *const *orig, int n, const char *name) {
    for (int i = 0; i < n; i++) {
        if (orig[i] == name) return i + 1;
    }
    return 0;
}

static int webFlavour(Inventory_t const &item) {
    int i = item.sub_category_id & (ITEM_SINGLE_STACK_MIN - 1);
    switch (item.category_id) {
        case TV_POTION1:
        case TV_POTION2:
            return i < MAX_COLORS ? webFind(web_flavours.colors, MAX_COLORS, colors[i]) : 0;
        case TV_FOOD:
            return i <= 20 ? webFind(web_flavours.mushrooms, MAX_MUSHROOMS, mushrooms[i]) : 0;
        case TV_STAFF:
            return i < MAX_WOODS ? webFind(web_flavours.woods, MAX_WOODS, woods[i]) : 0;
        case TV_WAND:
            return i < MAX_METALS ? webFind(web_flavours.metals, MAX_METALS, metals[i]) : 0;
        case TV_RING:
            return i < MAX_ROCKS ? webFind(web_flavours.rocks, MAX_ROCKS, rocks[i]) : 0;
        case TV_AMULET:
            return i < MAX_AMULETS ? webFind(web_flavours.amulets, MAX_AMULETS, amulets[i]) : 0;
        default:
            return 0;
    }
}

static int webKnown(Inventory_t const &item) {
    return itemSetColorlessAsIdentified(item.category_id, item.sub_category_id, item.identification) ? 1 : 0;
}

WEB_EXPORT(web_map) int32_t *web_map() {
    bool blind = (py.flags.status & config::player::status::PY_BLIND) != 0u;
    for (int y = 0; y < dg.height; y++) {
        for (int x = 0; x < dg.width; x++) {
            Tile_t const &t = dg.floor[y][x];
            int32_t *o = &web_map_buf[(y * MAX_WIDTH + x) * 4];
            char sym = ' ';
            int32_t tr = 0;
            int32_t mon = 0;
            bool seen = t.permanent_light || t.temporary_light || t.field_mark;
            if (t.creature_id == 1) {
                sym = '@';
            } else if (!blind && t.creature_id > 1 && monsters[t.creature_id].lit) {
                sym = (char) creatures_list[monsters[t.creature_id].creature_id].sprite;
                mon = (monsters[t.creature_id].creature_id + 1) | (t.creature_id << 16);
            }
            if (!blind && seen && t.treasure_id != 0 && game.treasure.list[t.treasure_id].category_id != TV_INVIS_TRAP) {
                Inventory_t const &it = game.treasure.list[t.treasure_id];
                tr = it.category_id | (it.sub_category_id << 8) | (webKnown(it) << 16) | (webFlavour(it) << 17);
                if (sym == ' ') sym = (char) it.sprite;
            }
            if (sym == ' ' && seen && !blind) {
                sym = t.feature_id <= MAX_CAVE_FLOOR ? '.' : '#';
            }
            int flags = (t.permanent_light ? 1 : 0) | (t.temporary_light ? 2 : 0) | (t.field_mark ? 4 : 0) | (t.perma_lit_room ? 8 : 0);
            o[0] = (uint8_t) sym | (t.feature_id << 8) | (flags << 16);
            o[1] = tr;
            o[2] = mon;
            o[3] = 0;
        }
    }
    return web_map_buf;
}

// General state, int32 array:
// 0 level, 1 player y, 2 player x, 3 height, 4 width, 5 race, 6 class, 7 store id (-1),
// 8 store owner id, 9 panel row_prt, 10 panel col_prt, 11 character generated, 12 blind,
// 13 hp, 14 max hp, 15 hallucinating, 16 max width const, 17 dead, 18 max depth, 19 gold
// 28 spell effect kind (1 bolt, 2 ball), 29 spell type, 30 bolt direction,
// 31 character choice menu (1 race, 2 sex, 3 class), 32 classes offered (bit field), 33 status flags
extern int web_fx_kind, web_fx_type, web_fx_dir, web_menu, web_menu_classes;
static int32_t web_state_buf[48];

WEB_EXPORT(web_state) int32_t *web_state() {
    int32_t *s = web_state_buf;
    s[0] = dg.current_level;
    s[1] = py.pos.y;
    s[2] = py.pos.x;
    s[3] = dg.height;
    s[4] = dg.width;
    s[5] = py.misc.race_id;
    s[6] = py.misc.class_id;
    s[7] = web_store_id;
    s[8] = web_store_id >= 0 ? stores[web_store_id].owner_id : -1;
    s[9] = dg.panel.row_prt;
    s[10] = dg.panel.col_prt;
    s[11] = game.character_generated ? 1 : 0;
    s[12] = (py.flags.status & config::player::status::PY_BLIND) != 0u ? 1 : 0;
    s[13] = py.misc.current_hp;
    s[14] = py.misc.max_hp;
    s[15] = py.flags.image;
    s[16] = MAX_WIDTH;
    s[17] = game.character_is_dead ? 1 : 0;
    s[18] = py.misc.max_dungeon_depth;
    s[19] = py.misc.au;
    s[20] = (int32_t) stores[0].owner_id;
    s[21] = (int32_t) stores[1].owner_id;
    s[22] = (int32_t) stores[2].owner_id;
    s[23] = (int32_t) stores[3].owner_id;
    s[24] = (int32_t) stores[4].owner_id;
    s[25] = (int32_t) stores[5].owner_id;
    s[26] = config::options::use_roguelike_keys ? 1 : 0;
    s[27] = py.flags.word_of_recall;
    s[28] = web_fx_kind;
    s[29] = web_fx_type;
    s[30] = web_fx_dir;
    s[31] = web_menu;
    s[32] = web_menu_classes;
    return s;
}

// Icons shown next to text lines (inventory, store, spell lists)
void webRowIcon(int row, int col, int kind, int a, int b) {
    if (row < 0 || row >= 24) return;
    web_scr.icon[row][0] = kind;
    web_scr.icon[row][1] = a;
    web_scr.icon[row][2] = b;
    web_scr.icon[row][3] = col;
}

void webItemIcon(int row, int col, Inventory_t const &item) {
    webRowIcon(row, col, 1, item.category_id, item.sub_category_id | (webKnown(item) << 8) | (webFlavour(item) << 9));
}

int main(int argc, char *argv[]);

// Entry point used with the reactor exec model (constructors run once in _initialize).
WEB_EXPORT(web_run) int web_run(int new_game) {
    static char a0[] = "umoria";
    static char a1[] = "-n";
    char *argv[3] = {a0, new_game ? a1 : nullptr, nullptr};
    return main(new_game ? 2 : 1, argv);
}
