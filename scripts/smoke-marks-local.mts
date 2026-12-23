// Смоук-тест локальных отметок (localStorage): конвертация v1→v2, устойчивость
// к битым данным, кэш снапшота, удаление пустых записей, подписка на изменения.
// Запуск: npx tsx --env-file=.env scripts/smoke-marks-local.mts
import assert from "node:assert/strict";

// Мок window.localStorage до импорта lib/marks (модуль обращается к window
// только внутри функций, импорт в Node безопасен)
const store = new Map<string, string>();
const listeners: Array<(e: { key: string | null }) => void> = [];
Object.assign(globalThis, {
  window: {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
    },
    addEventListener: (_: string, fn: (e: { key: string | null }) => void) =>
      void listeners.push(fn),
    removeEventListener: (_: string, fn: (e: { key: string | null }) => void) => {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    },
  },
});

const {
  MARKS_STORAGE_KEY,
  readLocalMarks,
  getMarksSnapshot,
  writeLocalMarks,
  setLocalCollection,
  subscribeMarks,
  countCollected,
} = await import("../src/lib/marks");

const LEGACY_KEY = "sobirushka_marks_v1";

// Конвертация v1→v2: legacy-строки, trade → have+trade, мусор отбрасывается
store.set(
  LEGACY_KEY,
  JSON.stringify({
    c1: {
      status: "collecting",
      items: { i1: "trade", i2: "have", i3: "want", bad: "bogus" },
    },
    junk: null,
  })
);
const converted = readLocalMarks();
assert.deepEqual(converted.c1.items.i1, { have: true, trade: true });
assert.deepEqual(converted.c1.items.i2, { have: true });
assert.deepEqual(converted.c1.items.i3, { want: true });
assert.equal(converted.c1.items.bad, undefined);
assert.equal(converted.c1.status, "collecting");
assert.equal(converted.junk, undefined);
assert.ok(store.has(MARKS_STORAGE_KEY));
assert.equal(store.has(LEGACY_KEY), false);
// Повторное чтение не ломает конвертированные данные
assert.deepEqual(readLocalMarks(), converted);

// Битый JSON → пустые отметки, без падения
store.set(MARKS_STORAGE_KEY, "{broken");
assert.deepEqual(readLocalMarks(), {});
// Массив/примитив вместо объекта → пусто
store.set(MARKS_STORAGE_KEY, "[]");
assert.deepEqual(readLocalMarks(), {});
store.set(MARKS_STORAGE_KEY, '"str"');
assert.deepEqual(readLocalMarks(), {});

// Кэш снапшота: стабильная ссылка при том же raw, новая после записи
store.set(
  MARKS_STORAGE_KEY,
  JSON.stringify({ c1: { items: { i1: { have: true } } } })
);
const snap1 = getMarksSnapshot();
assert.equal(getMarksSnapshot(), snap1);
writeLocalMarks({ c1: { items: { i1: { have: true }, i2: { want: true } } } });
const snap2 = getMarksSnapshot();
assert.notEqual(snap2, snap1);
assert.deepEqual(snap2.c1.items.i2, { want: true });

// countCollected: только «Есть»
assert.equal(countCollected(snap2.c1.items), 1);

// setLocalCollection: пустая запись удаляет коллекцию, пустой стор удаляет ключ
setLocalCollection("c2", { status: "completed", items: {} });
assert.equal(getMarksSnapshot().c2.status, "completed");
setLocalCollection("c2", { items: {} });
assert.equal(getMarksSnapshot().c2, undefined);
setLocalCollection("c1", { items: {} });
assert.equal(store.has(MARKS_STORAGE_KEY), false);
assert.deepEqual(getMarksSnapshot(), {});

// Подписка: слушатель вызывается при записи, отписка работает
writeLocalMarks({ c3: { items: { i9: { trade: true } } } });
let calls = 0;
const unsubscribe = subscribeMarks(() => calls++);
writeLocalMarks({ c3: { items: { i9: { trade: true }, i10: { have: true } } } });
assert.equal(calls, 1);
unsubscribe();
writeLocalMarks({});
assert.equal(calls, 1);

console.log(
  "SMOKE OK: localStorage v1→v2 (trade→have+trade), битые данные безопасны, кэш снапшота стабилен, пустые записи удаляются, подписка работает"
);
