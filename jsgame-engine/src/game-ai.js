// Sztuczna inteligencja w JSGame Engine — jak AI w Unreal Engine: AI Controller, Blackboard i Behavior Tree.
//
// ai_controller — AI Controller (AIC_): Blueprint z Event Graph (Event On Possess, Run Behavior Tree…), klasa bazowa
//   AIController. Klasa aktora (pionka) wskazuje go w Ustawieniach klasy › AI (defaults.aiController, defaults.autoPossessAI).
// blackboard — Blackboard (BB_): pamięć AI, bp.bb = { keys: [{ id, name, type, desc }], nextId }. Typy: GE_BB_TYPES.
// behavior_tree — Behavior Tree (BT_): bp.bt = { blackboard, root, rootX, rootY, nodes, nextId }. Węzeł:
//   { id, type, x, y, name, props, decorators: [{ id, type, props }], services: [{ id, type, props }], children: [id…] }.
//   root — id jedynego dziecka korzenia (Root). Kolejność dzieci = kolejność od lewej (x), jak w Unreal Engine.
// bt_task — zadanie z Blueprintu (BTT_, BTTask_BlueprintBase): Event Receive Execute AI … Finish Execute.
// bt_service — serwis z Blueprintu (BTS_, BTService_BlueprintBase): Event Receive Tick AI co Interval sekund.
// W grze działa to w game-runtime.js (AIController, Blackboard, BTRunner, BrainComponent, ruch z A*).

Object.assign(GE_KINDS, {
  ai_controller: { label: 'AI Controller', icon: '🧠', prefix: 'AIC_', color: '#2f8f83' },
  blackboard: { label: 'Blackboard (AI)', icon: '📋', prefix: 'BB_', color: '#4f6fb3' },
  behavior_tree: { label: 'Behavior Tree (AI)', icon: '🌳', prefix: 'BT_', color: '#3e9b4f' },
  bt_task: { label: 'Zadanie Behavior Tree (Task)', icon: '🟪', prefix: 'BTT_', color: '#7b4fc9' },
  bt_service: { label: 'Serwis Behavior Tree (Service)', icon: '🟩', prefix: 'BTS_', color: '#1f9a8a' }
});
Object.assign(GE_BP_DEFAULTS, { aiController: null, autoPossessAI: 'both' });
GE_CATS.push('AI');
GE_CODE_KINDS.push('ai_controller', 'bt_task', 'bt_service');
Object.assign(GE_KIND_BASE, { ai_controller: 'AIController', bt_task: 'BTTaskBlueprint', bt_service: 'BTServiceBlueprint' });
Object.assign(GE_KIND_CODE_LABEL, { ai_controller: 'AI Controller', bt_task: 'Zadanie Behavior Tree', bt_service: 'Serwis Behavior Tree' });
['AIController', 'BTTaskBlueprint', 'BTServiceBlueprint'].forEach((name) => GE_RESERVED.add(name));
// Klasa nadrzędna na pasku edytora Blueprintu (jak w Unreal Engine).
const GE_AI_PARENT_LABEL = { ai_controller: 'AIController', bt_task: 'BTTask_BlueprintBase', bt_service: 'BTService_BlueprintBase' };
const GE_AI_BP_KINDS = ['ai_controller', 'bt_task', 'bt_service'];

// Typy kluczy Blackboardu: [typ, nazwa jak w UE, typ pinu w Blueprincie].
const GE_BB_TYPES = [['bool', 'Bool', 'bool'], ['int', 'Int', 'int'], ['float', 'Float', 'float'], ['string', 'String', 'string'], ['vector', 'Vector', 'vector'], ['object', 'Object (aktor)', 'actor']];
const geBbPin = (type) => GE_BB_TYPES.find(([t]) => t === type)?.[2] ?? 'float';
const geBbLabel = (type) => GE_BB_TYPES.find(([t]) => t === type)?.[1] ?? type;
const geBbColor = (type) => GE_TYPES[geBbPin(type)]?.color ?? '#aaa';
const GE_AUTO_POSSESS = [['disabled', 'Disabled'], ['world', 'Placed in World'], ['spawned', 'Spawned'], ['both', 'Placed in World or Spawned']];
const GE_BT_ABORTS = [['none', 'None'], ['self', 'Self'], ['lower', 'Lower Priority'], ['both', 'Both']];
const geAiUi = () => (ge.ai ??= { sel: {} });

// ---------- Węzły Behavior Tree: kompozyty, zadania, dekoratory, serwisy ----------
// props: { id, label, kind, def, types (kind 'key'), options (kind 'choice'), hint }.
// kind: key — klucz Blackboardu (id klucza), op / value — porównanie dla typu klucza, float, int, bool, choice,
// sound, tree (inny Behavior Tree), class (Blueprint zadania lub serwisu).
const geBtKey = (types = null, label = 'Blackboard Key', hint = '') => ({ id: 'key', label, kind: 'key', types, hint });
const GE_BT_NODES = {
  selector: { cat: 'composite', label: 'Selector', icon: '?', color: '#4a4a4a',
    desc: 'Wykonuje dzieci od lewej do prawej, aż któreś się UDA — wtedy kończy się sukcesem (jak „albo”). Gdy wszystkie się nie udadzą — porażka. Zwykle na górze: najpierw najważniejsze zachowanie (gonię gracza), a na końcu domyślne (patroluję).' },
  sequence: { cat: 'composite', label: 'Sequence', icon: '→', color: '#4a4a4a',
    desc: 'Wykonuje dzieci od lewej do prawej, dopóki się UDAJĄ (jak „i”). Pierwsza porażka kończy całą sekwencję porażką. Np. znajdź punkt → idź do niego → poczekaj.' },
  parallel: { cat: 'composite', label: 'Simple Parallel', icon: '⇉', color: '#4a4a4a',
    desc: 'Pierwsze dziecko (zadanie główne) i drugie (tło, np. cała gałąź) działają jednocześnie. Tło powtarza się, dopóki trwa zadanie główne.',
    props: [{ id: 'finish', label: 'Finish Mode', kind: 'choice', def: 'immediate', options: [['immediate', 'Immediate'], ['delayed', 'Delayed']], hint: 'Immediate — po końcu zadania głównego tło od razu jest przerywane. Delayed — czeka, aż tło skończy swój obieg.' }] },
  move_to: { cat: 'task', label: 'Move To', icon: '🏃', color: '#6b3fa0',
    desc: 'Pionek idzie do aktora albo punktu z klucza Blackboardu i omija przeszkody (ścieżka z A*). Gdy cel w Blackboardzie się zmieni, idzie do nowego. Z grawitacją (platformówka) idzie w poziomie i podskakuje przed przeszkodą.',
    props: [geBtKey(['object', 'vector']), { id: 'radius', label: 'Acceptable Radius', kind: 'float', def: 8, hint: 'Z jakiej odległości (piksele) cel liczy się jako osiągnięty.' },
      { id: 'overlap', label: 'Stop on Overlap', kind: 'bool', def: true, hint: 'Cel-aktor: zatrzymaj się, gdy pionek dotknie jego kształtu (a nie środka).' }] },
  move_direct: { cat: 'task', label: 'Move Directly Toward', icon: '➜', color: '#6b3fa0',
    desc: 'Jak Move To, ale prosto do celu, bez szukania drogi wokół przeszkód.',
    props: [geBtKey(['object', 'vector']), { id: 'radius', label: 'Acceptable Radius', kind: 'float', def: 8 }, { id: 'overlap', label: 'Stop on Overlap', kind: 'bool', def: true }] },
  wait: { cat: 'task', label: 'Wait', icon: '⏳', color: '#6b3fa0', desc: 'Czeka podaną liczbę sekund (± losowe odchylenie) i kończy się sukcesem.',
    props: [{ id: 'time', label: 'Wait Time (s)', kind: 'float', def: 2 }, { id: 'deviation', label: 'Random Deviation (s)', kind: 'float', def: 0 }] },
  wait_bb: { cat: 'task', label: 'Wait Blackboard Time', icon: '⏳', color: '#6b3fa0', desc: 'Czeka tyle sekund, ile jest w kluczu Blackboardu (Float).',
    props: [geBtKey(['float', 'int'])] },
  rotate_to: { cat: 'task', label: 'Rotate to face BB entry', icon: '↻', color: '#6b3fa0', desc: 'Obraca pionka przodem do aktora albo punktu z Blackboardu.',
    props: [geBtKey(['object', 'vector']), { id: 'precision', label: 'Precision (°)', kind: 'float', def: 10 }] },
  play_sound: { cat: 'task', label: 'Play Sound', icon: '🔊', color: '#6b3fa0', desc: 'Odtwarza dźwięk i od razu kończy się sukcesem.',
    props: [{ id: 'sound', label: 'Sound to Play', kind: 'sound', def: 'blip' }] },
  run_bt: { cat: 'task', label: 'Run Behavior Tree', icon: '🌳', color: '#2f6f3a', desc: 'Uruchamia inny Behavior Tree (poddrzewo) i kończy się jego wynikiem. Poddrzewo korzysta z tego samego Blackboardu.',
    props: [{ id: 'tree', label: 'Behavior Asset', kind: 'tree' }] },
  finish: { cat: 'task', label: 'Finish With Result', icon: '🏁', color: '#6b3fa0', desc: 'Od razu kończy się wybranym wynikiem.',
    props: [{ id: 'result', label: 'Result', kind: 'choice', def: 'succeeded', options: [['succeeded', 'Succeeded'], ['failed', 'Failed']] }] },
  bp_task: { cat: 'task', label: 'Zadanie z Blueprintu', icon: '🟪', color: '#7b4fc9', desc: 'Twoje zadanie (BTT_): Event Receive Execute AI, a na końcu Finish Execute. Zmienne z „Instance Editable” ustawisz tu, w Szczegółach.',
    props: [{ id: 'cls', label: 'Klasa zadania', kind: 'class', of: 'bt_task' }] }
};
const GE_BT_DECORATORS = {
  blackboard: { label: 'Blackboard', full: 'Blackboard Based Condition', cond: true,
    desc: 'Warunek na kluczu Blackboardu (np. TargetActor Is Set). Nie spełniony — węzeł się nie wykona. Observer Aborts przerywa węzeł, gdy warunek się zmieni.',
    props: [geBtKey(null), { id: 'op', label: 'Key Query', kind: 'op' }, { id: 'value', label: 'Wartość', kind: 'value' }] },
  compare_bb: { label: 'Compare BBEntries', cond: true, desc: 'Porównuje dwa klucze Blackboardu (np. czy cel to ten sam aktor).',
    props: [{ id: 'op', label: 'Operator', kind: 'choice', def: '==', options: [['==', 'Is Equal To'], ['!=', 'Is Not Equal To']] }, geBtKey(null, 'Blackboard Key A'), { id: 'key2', label: 'Blackboard Key B', kind: 'key' }] },
  is_at_location: { label: 'Is At Location', cond: true, desc: 'Spełniony, gdy pionek jest blisko aktora albo punktu z Blackboardu.',
    props: [geBtKey(['object', 'vector']), { id: 'radius', label: 'Acceptable Radius', kind: 'float', def: 50 }] },
  cooldown: { label: 'Cooldown', desc: 'Po wykonaniu węzła blokuje go na podany czas (np. atak co 3 sekundy).', props: [{ id: 'time', label: 'Cool Down Time (s)', kind: 'float', def: 5 }] },
  loop: { label: 'Loop', desc: 'Wykonuje węzeł kilka razy pod rząd (albo bez końca).', props: [{ id: 'count', label: 'Num Loops', kind: 'int', def: 3 }, { id: 'infinite', label: 'Infinite Loop', kind: 'bool', def: false }] },
  conditional_loop: { label: 'Conditional Loop', desc: 'Powtarza węzeł, dopóki warunek na kluczu Blackboardu jest spełniony.',
    props: [geBtKey(null), { id: 'op', label: 'Key Query', kind: 'op' }, { id: 'value', label: 'Wartość', kind: 'value' }] },
  time_limit: { label: 'Time Limit', desc: 'Przerywa węzeł porażką, jeśli trwa dłużej niż podany czas.', props: [{ id: 'time', label: 'Time Limit (s)', kind: 'float', def: 5 }] },
  force_success: { label: 'Force Success', desc: 'Węzeł zawsze kończy się sukcesem (także gdy się nie udał).', props: [] }
};
const GE_BT_SERVICES = {
  default_focus: { label: 'Set default focus', desc: 'Co Interval sekund obraca pionka przodem do aktora albo punktu z Blackboardu (Focus).',
    props: [geBtKey(['object', 'vector'])] },
  bp_service: { label: 'Serwis z Blueprintu', desc: 'Twój serwis (BTS_): co Interval sekund Event Receive Tick AI — np. sprawdza, czy widać gracza, i zapisuje to w Blackboardzie.',
    props: [{ id: 'cls', label: 'Klasa serwisu', kind: 'class', of: 'bt_service' }] }
};
const GE_BT_OPS = {
  flag: [['set', 'Is Set'], ['notset', 'Is Not Set']],
  number: [['==', 'Is Equal To'], ['!=', 'Is Not Equal To'], ['<', 'Is Less Than'], ['<=', 'Is Less Than Or Equal To'], ['>', 'Is Greater Than'], ['>=', 'Is Greater Than Or Equal To']],
  string: [['==', 'Is Equal To'], ['!=', 'Is Not Equal To'], ['contains', 'Contains'], ['notcontains', 'Not Contains']]
};
const geBtOpGroup = (type) => (type === 'int' || type === 'float' ? 'number' : type === 'string' ? 'string' : 'flag');
const geBtIsComposite = (n) => GE_BT_NODES[n?.type]?.cat === 'composite';

// ---------- Dane: domyślne wartości, odwołania ----------

const geAiMaxId = (list) => Math.max(0, ...list.map((x) => Number(String(x?.id ?? '').replace(/^\D+/, '')) || 0));
const geAiPropsDefaults = (defs, props = {}) => {
  const out = { ...props };
  (defs ?? []).forEach((p) => {
    if (out[p.id] === undefined && p.def !== undefined) out[p.id] = p.def;
  });
  return out;
};

function geAiAssetDefaults(bp) {
  const kind = geKind(bp);
  if (GE_AI_BP_KINDS.includes(kind)) {
    bp.interfaces = Array.isArray(bp.interfaces) ? bp.interfaces : [];
    bp.funcs = Array.isArray(bp.funcs) ? bp.funcs : [];
  }
  if (kind === 'blackboard') {
    const b = bp.bb ?? {};
    const types = GE_BB_TYPES.map(([t]) => t);
    const keys = (Array.isArray(b.keys) ? b.keys : []).filter((k) => k && k.id).map((k) => ({
      id: k.id, name: GE_RT.ident(k.name || 'Klucz'), type: types.includes(k.type) ? k.type : 'bool', desc: String(k.desc ?? '')
    }));
    bp.bb = { keys, nextId: Math.max(Number(b.nextId) || 1, geAiMaxId(keys) + 1) };
  }
  if (kind === 'behavior_tree') {
    const t = bp.bt ?? {};
    const list = (x) => (Array.isArray(x) ? x.filter((i) => i && i.id) : []);
    const nodes = list(t.nodes).filter((n) => GE_BT_NODES[n.type]).map((n) => ({
      id: n.id, type: n.type, x: Number(n.x) || 0, y: Number(n.y) || 0, name: String(n.name ?? ''),
      props: geAiPropsDefaults(GE_BT_NODES[n.type].props, n.props),
      decorators: list(n.decorators).filter((d) => GE_BT_DECORATORS[d.type]).map((d) => ({ id: d.id, type: d.type, props: geAiPropsDefaults(GE_BT_DECORATORS[d.type].props, { abort: 'none', inverse: false, ...d.props }) })),
      services: list(n.services).filter((s) => GE_BT_SERVICES[s.type]).map((s) => ({ id: s.id, type: s.type, props: geAiPropsDefaults(GE_BT_SERVICES[s.type].props, { interval: 0.5, deviation: 0.1, ...s.props }) })),
      children: Array.isArray(n.children) ? n.children.map(String) : []
    }));
    // Każdy węzeł ma najwyżej jednego rodzica, zadania nie mają dzieci, bez pętli.
    const ids = new Set(nodes.map((n) => n.id));
    const owned = new Set();
    const root = ids.has(t.root) ? t.root : null;
    if (root) owned.add(root);
    nodes.forEach((n) => {
      n.children = geBtIsComposite(n) ? n.children.filter((c) => ids.has(c) && c !== n.id && !owned.has(c) && owned.add(c)) : [];
    });
    const sub = [...nodes.flatMap((n) => [...n.decorators, ...n.services])];
    bp.bt = {
      blackboard: t.blackboard || null, root, rootX: Number.isFinite(Number(t.rootX)) ? Number(t.rootX) : 0, rootY: Number.isFinite(Number(t.rootY)) ? Number(t.rootY) : 0,
      nodes, nextId: Math.max(Number(t.nextId) || 1, geAiMaxId([...nodes, ...sub]) + 1)
    };
    geBtBreakCycles(bp.bt);
  }
}

// Pętla w danych (węzeł jest swoim przodkiem) — odcina dziecko, które ją zamyka.
function geBtBreakCycles(bt) {
  const byId = new Map(bt.nodes.map((n) => [n.id, n]));
  const seen = new Set();
  const walk = (id, path) => {
    const n = byId.get(id);
    if (!n) return;
    seen.add(id);
    n.children = n.children.filter((c) => !path.has(c));
    n.children.forEach((c) => walk(c, new Set([...path, c])));
  };
  if (bt.root) walk(bt.root, new Set([bt.root]));
  bt.nodes.forEach((n) => {
    if (!seen.has(n.id)) walk(n.id, new Set([n.id]));
  });
}

const geBtNode = (bt, id) => bt.nodes.find((n) => n.id === id) ?? null;
const geBtParent = (bt, id) => (bt.root === id ? 'root' : bt.nodes.find((n) => n.children.includes(id))?.id ?? null);
const geBtKids = (bt, n) => n.children.map((c) => geBtNode(bt, c)).filter(Boolean);
const geBtBb = (project, bt) => geAsset(project, bt.blackboard, 'blackboard');
const geBtKeyOf = (project, bt, keyId) => geBtBb(project, bt)?.bb.keys.find((k) => k.id === keyId) ?? null;
// Element zaznaczony w edytorze drzewa: { kind: 'root' | 'node' | 'dec' | 'svc', id, node }.
const geBtSel = (bp) => geAiUi().sel[bp.id] ?? null;
const geBtItem = (bt, sel) => {
  if (!sel) return null;
  const n = geBtNode(bt, sel.node ?? sel.id);
  if (sel.kind === 'node') return n;
  if (sel.kind === 'dec') return n?.decorators.find((d) => d.id === sel.id) ?? null;
  if (sel.kind === 'svc') return n?.services.find((s) => s.id === sel.id) ?? null;
  return null;
};

// Czy węzeł a jest przodkiem węzła b (albo nim samym).
function geBtIsAncestor(bt, a, b) {
  for (let id = b, guard = 0; id && guard < 999; guard++) {
    if (id === a) return true;
    const p = geBtParent(bt, id);
    id = p === 'root' ? null : p;
  }
  return false;
}

// Dzieci po kolei od lewej — tak, jak je wykona drzewo (Unreal Engine liczy kolejność z położenia X).
function geBtSortKids(bt, parent) {
  const n = geBtNode(bt, parent);
  if (n) n.children.sort((a, b) => (geBtNode(bt, a)?.x ?? 0) - (geBtNode(bt, b)?.x ?? 0));
}

function geBtSetParent(bt, child, parent) {
  if (!child || child === parent || (parent !== 'root' && geBtIsAncestor(bt, child, parent))) return false;
  const p = parent === 'root' ? null : geBtNode(bt, parent);
  if (parent !== 'root' && !geBtIsComposite(p)) return false;
  const old = geBtParent(bt, child);
  if (old === 'root') bt.root = null;
  else if (old) geBtNode(bt, old).children = geBtNode(bt, old).children.filter((c) => c !== child);
  if (parent === 'root') bt.root = child;
  else {
    p.children.push(child);
    geBtSortKids(bt, parent);
  }
  return true;
}

// Kolejność wykonania (numery w rogu węzłów, jak w Unreal Engine).
function geBtOrder(bt) {
  const order = new Map();
  let i = 0;
  const walk = (id) => {
    const n = geBtNode(bt, id);
    if (!n || order.has(id)) return;
    order.set(id, i++);
    n.children.forEach(walk);
  };
  if (bt.root) walk(bt.root);
  return order;
}

const geAiClassName = (id) => geProj()?.blueprints.find((b) => b.id === id)?.name ?? null;
const geBtNodeTitle = (n) => (n.type === 'bp_task' ? geAiClassName(n.props.cls) ?? '(wybierz zadanie)' : GE_BT_NODES[n.type].label);

// Opis ustawień elementu w jednej linii (pod nazwą w węźle).
function geBtSummary(project, bt, item, defs) {
  const p = item.props ?? {};
  const key = (id) => {
    const k = geBtKeyOf(project, bt, p[id]);
    return k ? k.name : '<i>(wybierz klucz)</i>';
  };
  switch (item.type) {
    case 'move_to': case 'move_direct': return `Cel: ${key('key')}`;
    case 'wait': return `${Number(p.time) || 0} s${Number(p.deviation) ? ` ± ${Number(p.deviation)}` : ''}`;
    case 'wait_bb': return `Czas: ${key('key')}`;
    case 'rotate_to': return `Do: ${key('key')}`;
    case 'play_sound': return `🔊 ${geEsc(geAiSoundName(project, p.sound))}`;
    case 'run_bt': return `🌳 ${geEsc(geAsset(project, p.tree, 'behavior_tree')?.name ?? '(wybierz drzewo)')}`;
    case 'finish': return p.result === 'failed' ? 'Failed' : 'Succeeded';
    case 'parallel': return p.finish === 'delayed' ? 'Finish Mode: Delayed' : 'Finish Mode: Immediate';
    case 'blackboard': case 'conditional_loop': {
      const k = geBtKeyOf(project, bt, p.key);
      const ops = GE_BT_OPS[geBtOpGroup(k?.type)];
      const op = ops.find(([o]) => o === p.op)?.[1] ?? ops[0][1];
      const value = k?.type === 'string' ? `„${geEsc(p.value ?? '')}”` : Number(p.value) || 0;
      return `${key('key')} ${op}${k && geBtOpGroup(k.type) !== 'flag' ? ` ${value}` : ''}`;
    }
    case 'compare_bb': return `${key('key')} ${p.op === '!=' ? '≠' : '='} ${key('key2')}`;
    case 'is_at_location': return `${key('key')} (≤ ${Number(p.radius) || 0})`;
    case 'cooldown': return `${Number(p.time) || 0} s`;
    case 'loop': return p.infinite ? '∞' : `${Math.max(1, Math.trunc(Number(p.count)) || 1)}×`;
    case 'time_limit': return `${Number(p.time) || 0} s`;
    case 'default_focus': return `Focus: ${key('key')}`;
  }
  return '';
}
const geAiSoundName = (project, id) => geAsset(project, id, 'sound')?.name ?? GE_SOUNDS.find(([k]) => k === id)?.[1] ?? '(brak)';

// ---------- Dane dla gry (geGameData) ----------

function geAiGameData(project) {
  const names = geNames(project);
  const blackboards = {};
  const behaviorTrees = {};
  project.blueprints.filter((b) => geKind(b) === 'blackboard').forEach((b) => {
    blackboards[b.id] = { name: b.name, keys: b.bb.keys.map((k) => ({ name: k.name, type: k.type })) };
  });
  project.blueprints.filter((b) => geKind(b) === 'behavior_tree').forEach((b) => {
    const bt = b.bt;
    const bb = geBtBb(project, bt);
    const keyName = (id) => bb?.bb.keys.find((k) => k.id === id)?.name ?? '';
    // Zmienne Instance Editable zadania / serwisu z Blueprintu: { "idKlasy:idZmiennej": wartość } (jak zmienne aktora na poziomie).
    const vars = (clsId, values) => {
      const cls = project.blueprints.find((x) => x.id === clsId);
      const out = {};
      (cls?.variables ?? []).forEach((v) => {
        if (v.editable && values?.[v.id] !== undefined && ['bool', 'int', 'float', 'string'].includes(v.type)) out[`${cls.id}:${v.id}`] = values[v.id];
      });
      return out;
    };
    const item = (x, kind) => {
      const p = x.props ?? {};
      const out = { id: `${b.id}:${x.id}`, type: x.type };
      ['radius', 'time', 'deviation', 'precision', 'count', 'interval'].forEach((k) => {
        if (p[k] !== undefined) out[k] = Number(p[k]) || 0;
      });
      ['overlap', 'infinite', 'inverse'].forEach((k) => {
        if (p[k] !== undefined) out[k] = !!p[k];
      });
      ['op', 'finish', 'result', 'abort'].forEach((k) => {
        if (p[k] !== undefined) out[k] = String(p[k]);
      });
      if (p.key !== undefined) out.key = keyName(p.key);
      if (p.key2 !== undefined) out.key2 = keyName(p.key2);
      if (p.value !== undefined) out.value = p.value;
      if (p.sound) out.sound = geSoundExists(project, p.sound) ? p.sound : '';
      if (p.tree) out.tree = p.tree;
      if (kind === 'class') {
        out.cls = p.cls ?? null;
        out.clsName = names.classes.get(p.cls) ?? 'BTNode';
        out.vars = vars(p.cls, p.vars);
      }
      return out;
    };
    const seen = new Set();
    const node = (id) => {
      const n = geBtNode(bt, id);
      if (!n || seen.has(id)) return null;
      seen.add(id);
      const composite = geBtIsComposite(n) || n.type === 'run_bt';
      const sorted = [...n.children].sort((x, y) => (geBtNode(bt, x)?.x ?? 0) - (geBtNode(bt, y)?.x ?? 0));
      return {
        ...item(n, n.type === 'bp_task' ? 'class' : null),
        kind: composite ? 'composite' : 'task',
        name: n.name || geBtNodeTitle(n),
        decorators: n.decorators.map((d) => item(d)),
        services: n.services.map((s) => item(s, s.type === 'bp_service' ? 'class' : null)),
        children: geBtIsComposite(n) ? sorted.map(node).filter(Boolean) : []
      };
    };
    behaviorTrees[b.id] = { name: b.name, blackboard: bb ? bb.id : null, root: bt.root ? node(bt.root) : null };
  });
  return { blackboards, behaviorTrees };
}

// Problemy drzewa (czerwone ramki w edytorze i lista w Szczegółach): [{ id (węzeł), msg, warn }].
function geBtProblems(project, bp) {
  const bt = bp.bt;
  const out = [];
  const add = (id, msg, warn = false) => out.push({ id, msg, warn });
  const bb = geBtBb(project, bt);
  if (!bt.root) add(null, 'Root nie ma dziecka — przeciągnij z dolnego brzegu Root do węzła (albo w puste miejsce).');
  if (bt.blackboard && !bb) add(null, 'Wybrany Blackboard został usunięty.');
  const reach = new Set();
  const walk = (id) => {
    const n = geBtNode(bt, id);
    if (!n || reach.has(id)) return;
    reach.add(id);
    n.children.forEach(walk);
  };
  if (bt.root) walk(bt.root);
  const checkKeys = (n, item, defs, what) => {
    (defs ?? []).forEach((p) => {
      if (p.kind !== 'key') return;
      const k = geBtKeyOf(project, bt, item.props[p.id]);
      if (!bb) add(n.id, `${what}: wybierz Blackboard drzewa (Szczegóły › Blackboard Asset).`);
      else if (!k) add(n.id, `${what}: wybierz ${p.label}.`);
      else if (p.types && !p.types.includes(k.type)) add(n.id, `${what}: klucz ${k.name} ma typ ${geBbLabel(k.type)}, a potrzebny jest ${p.types.map(geBbLabel).join(' albo ')}.`);
    });
  };
  bt.nodes.forEach((n) => {
    const def = GE_BT_NODES[n.type];
    const what = n.name || geBtNodeTitle(n);
    if (!reach.has(n.id)) add(n.id, `${what} nie jest połączony z Root, więc się nie wykona.`, true);
    if (geBtIsComposite(n) && !n.children.length) add(n.id, `${what} nie ma dzieci — przeciągnij z jego dolnego brzegu.`);
    if (n.type === 'parallel') {
      const kids = geBtKids(bt, n);
      if (kids.length !== 2) add(n.id, 'Simple Parallel potrzebuje dokładnie dwojga dzieci: zadania głównego (lewe) i tła (prawe).');
      else if (geBtIsComposite(kids[0])) add(n.id, 'Simple Parallel: pierwsze (lewe) dziecko musi być zadaniem.');
    }
    if (n.type === 'bp_task' && !geAsset(project, n.props.cls, 'bt_task')) add(n.id, `${what}: wybierz klasę zadania (BTT_).`);
    if (n.type === 'run_bt') {
      if (!geAsset(project, n.props.tree, 'behavior_tree')) add(n.id, 'Run Behavior Tree: wybierz drzewo.');
      else if (n.props.tree === bp.id) add(n.id, 'Run Behavior Tree uruchamia to samo drzewo — będzie się wywoływać bez końca.');
    }
    checkKeys(n, n, def.props, what);
    n.decorators.forEach((d) => checkKeys(n, d, GE_BT_DECORATORS[d.type].props, `${what} › ${GE_BT_DECORATORS[d.type].label}`));
    n.services.forEach((s) => {
      checkKeys(n, s, GE_BT_SERVICES[s.type].props, `${what} › ${GE_BT_SERVICES[s.type].label}`);
      if (s.type === 'bp_service' && !geAsset(project, s.props.cls, 'bt_service')) add(n.id, `${what}: wybierz klasę serwisu (BTS_).`);
    });
  });
  return out;
}

// ---------- Węzły Blueprintów ----------

// Klucze wszystkich Blackboardów projektu (bez powtórzeń), opcjonalnie tylko jednego typu: [[nazwa, opis]].
function geAiKeyChoices(type = null) {
  const p = geProj();
  const seen = new Map();
  (p?.blueprints ?? []).filter((b) => geKind(b) === 'blackboard').forEach((b) => b.bb.keys.forEach((k) => {
    if (type && k.type !== type) return;
    if (!seen.has(k.name)) seen.set(k.name, []);
    seen.get(k.name).push(b.name);
  }));
  return [...seen].sort(([a], [b]) => a.localeCompare(b)).map(([name, bbs]) => [name, `${name} (${bbs.join(', ')})`]);
}
const geAiKeyExists = (project, name, type) => project.blueprints.some((b) => geKind(b) === 'blackboard' && b.bb.keys.some((k) => k.name === name && (!type || k.type === type)));
const geAiWithCurrent = (list, v) => (v && !list.some(([x]) => x === v) ? [[v, `${v} (brak w Blackboardach)`], ...list] : list);
const geAiAssetChoices = (kind) => (geProj()?.blueprints ?? []).filter((b) => geKind(b) === kind).map((b) => [b.id, b.name]);
const geAiAssetName = (id, kind, fallback) => geAsset(geProj() ?? { blueprints: [] }, id, kind)?.name ?? fallback;
const geAiKeyProp = (type) => ({ id: 'key', name: 'Key', kind: 'choice', placeholder: '— wybierz klucz —', options: (n) => geAiWithCurrent(geAiKeyChoices(type), n.props?.key) });
const geAiKeyCheck = (type) => (n, bp, project) => (!n.props?.key ? 'Wybierz klucz Blackboardu w tym węźle.'
  : geAiKeyExists(project, n.props.key, type) ? null : `Żaden Blackboard nie ma klucza „${n.props.key}”${type ? ` typu ${geBbLabel(type)}` : ''}.`);
const geAiKeyTitle = (n) => (n.props?.key ? ` (${n.props.key})` : '');
const geAiTarget = (name = 'Target') => geSelf('target', name);
const GE_AI_TARGET_KINDS = ['actor', 'level', 'ai_controller', 'bt_task', 'bt_service'];
const geAiEvOut = (pawnName = 'Controlled Pawn') => [geX('then'), geP('ctrl', 'Owner Controller', 'actor', null, { expr: 'ownerController' }), geP('pawn', pawnName, 'actor', null, { expr: 'controlledPawn' })];

const GE_AI_NODES = [
  // ---------- Zdarzenia AI Controllera ----------
  { type: 'ev_ai_possess', title: 'Event On Possess', pl: 'Gdy przejmę pionka (Possess)', cat: 'Zdarzenia', kind: 'event', method: 'onPossess', params: 'possessedPawn', kinds: ['ai_controller'],
    desc: 'Uruchamia się, gdy AI Controller zaczyna sterować pionkiem (Possess) — zwykle na starcie gry. Tu wywołaj Run Behavior Tree.',
    outs: [geX('then'), geP('pawn', 'Possessed Pawn', 'actor', null, { expr: 'possessedPawn' })] },
  { type: 'ev_ai_unpossess', title: 'Event On Unpossess', pl: 'Gdy puszczę pionka (Unpossess)', cat: 'Zdarzenia', kind: 'event', method: 'onUnpossess', params: 'unpossessedPawn', kinds: ['ai_controller'],
    desc: 'Uruchamia się, gdy AI Controller przestaje sterować pionkiem (Unpossess albo pionek został zniszczony).',
    outs: [geX('then'), geP('pawn', 'Unpossessed Pawn', 'actor', null, { expr: 'unpossessedPawn' })] },
  // ---------- Zdarzenia zadań i serwisów z Blueprintów ----------
  { type: 'ev_bt_execute', title: 'Event Receive Execute AI', pl: 'Gdy zadanie startuje', cat: 'Zdarzenia', kind: 'event', method: 'receiveExecuteAI', params: 'ownerController, controlledPawn', kinds: ['bt_task'],
    desc: 'Behavior Tree uruchamia to zadanie. Zrób, co trzeba, a na końcu wywołaj Finish Execute (Success — udało się albo nie). Bez Finish Execute zadanie trwa dalej (Receive Tick AI).',
    outs: geAiEvOut() },
  { type: 'ev_bt_tick', title: 'Event Receive Tick AI', pl: 'Co klatkę (zadanie) / co Interval (serwis)', cat: 'Zdarzenia', kind: 'event', method: 'receiveTickAI', params: 'ownerController, controlledPawn, deltaSeconds', kinds: ['bt_task', 'bt_service'],
    desc: 'Zadanie: co klatkę, dopóki działa. Serwis: co Interval sekund, dopóki działa gałąź, do której jest przypięty — np. sprawdź, czy gracz jest blisko, i zapisz to w Blackboardzie.',
    outs: [...geAiEvOut(), geP('delta', 'Delta Seconds', 'float', 0, { expr: 'deltaSeconds' })] },
  { type: 'ev_bt_abort', title: 'Event Receive Abort AI', pl: 'Gdy zadanie zostanie przerwane', cat: 'Zdarzenia', kind: 'event', method: 'receiveAbortAI', params: 'ownerController, controlledPawn', kinds: ['bt_task'],
    desc: 'Drzewo przerwało to zadanie (np. Observer Aborts albo Time Limit) — posprzątaj, np. zatrzymaj ruch.', outs: geAiEvOut() },
  { type: 'ev_bt_activation', title: 'Event Receive Activation AI', pl: 'Gdy serwis się włącza', cat: 'Zdarzenia', kind: 'event', method: 'receiveActivationAI', params: 'ownerController, controlledPawn', kinds: ['bt_service'],
    desc: 'Gałąź z tym serwisem zaczęła działać.', outs: geAiEvOut() },
  { type: 'ev_bt_deactivation', title: 'Event Receive Deactivation AI', pl: 'Gdy serwis się wyłącza', cat: 'Zdarzenia', kind: 'event', method: 'receiveDeactivationAI', params: 'ownerController, controlledPawn', kinds: ['bt_service'],
    desc: 'Gałąź z tym serwisem przestała działać.', outs: geAiEvOut() },
  { type: 'bt_finish', title: 'Finish Execute', pl: 'Zakończ zadanie', cat: 'AI', kind: 'exec', kinds: ['bt_task'], noConstruction: true,
    desc: 'Kończy zadanie Behavior Tree: Success zaznaczone — udało się (Sequence idzie dalej), odznaczone — nie udało się (Selector próbuje następnego).',
    ins: [geX(), geP('ok', 'Success', 'bool', true)], outs: [geX('then')], stmt: (c) => `this.finishExecute(${c.in('ok')});` },
  { type: 'bt_finish_abort', title: 'Finish Abort', pl: 'Zakończ przerwane zadanie', cat: 'AI', kind: 'exec', kinds: ['bt_task'],
    desc: 'Potwierdza przerwanie zadania (po Event Receive Abort AI).', ins: [geX()], outs: [geX('then')], stmt: () => 'this.finishAbort();' },
  // ---------- AI Controller ----------
  { type: 'ai_run_bt', title: (n) => `Run Behavior Tree (${geAiAssetName(n.props?.tree, 'behavior_tree', '?')})`, pl: 'Uruchom Behavior Tree', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS, noConstruction: true,
    desc: 'AI Controller zaczyna wykonywać Behavior Tree (i bierze jego Blackboard). Target — AI Controller albo jego pionek; pionek bez kontrolera dostaje zwykły AIController.',
    props: [{ id: 'tree', name: 'BT Asset', kind: 'choice', placeholder: '— wybierz Behavior Tree —', options: () => geAiAssetChoices('behavior_tree') }],
    check: (n, bp, project) => (geAsset(project, n.props?.tree, 'behavior_tree') ? null : 'Wybierz Behavior Tree w tym węźle.'),
    ins: [geX(), geAiTarget()], outs: [geX('then'), geP('out', 'Return Value', 'bool', null, { local: 'btok' })],
    stmt: (c) => `${c.local('out')} = G.aiRunBehaviorTree(${c.in('target')}, ${JSON.stringify(String(c.prop('tree') ?? ''))});` },
  { type: 'ai_use_bb', title: (n) => `Use Blackboard (${geAiAssetName(n.props?.bb, 'blackboard', '?')})`, pl: 'Użyj Blackboardu', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS, noConstruction: true,
    desc: 'AI Controller dostaje Blackboard (pamięć) bez uruchamiania drzewa — np. żeby od razu zapisać w nim wartości. Run Behavior Tree robi to samo.',
    props: [{ id: 'bb', name: 'Blackboard Asset', kind: 'choice', placeholder: '— wybierz Blackboard —', options: () => geAiAssetChoices('blackboard') }],
    check: (n, bp, project) => (geAsset(project, n.props?.bb, 'blackboard') ? null : 'Wybierz Blackboard w tym węźle.'),
    ins: [geX(), geAiTarget()], outs: [geX('then'), geP('out', 'Return Value', 'bool', null, { local: 'bbok' })],
    stmt: (c) => `${c.local('out')} = G.aiUseBlackboard(${c.in('target')}, ${JSON.stringify(String(c.prop('bb') ?? ''))});` },
  { type: 'ai_get_pawn', title: 'Get Controlled Pawn', pl: 'Pionek AI Controllera', cat: 'AI', kind: 'pure', kinds: GE_AI_TARGET_KINDS,
    desc: 'Pionek (aktor), którym steruje AI Controller. W zadaniu i serwisie — pionek drzewa.',
    ins: [geAiTarget('Target (Controller)')], outs: [geP('out', 'Return Value', 'actor')], expr: (c) => `G.aiPawn(${c.in('target')})` },
  { type: 'ai_get_controller', title: 'Get AI Controller', pl: 'AI Controller aktora', cat: 'AI', kind: 'pure',
    desc: 'AI Controller, który steruje aktorem (albo pusty). Podłącz go do węzłów AI Controllera albo Cast To.',
    ins: [geP('actor', 'Controlled Actor', 'actor', null)], outs: [geP('out', 'Return Value', 'actor')], expr: (c) => `G.aiOf(${c.in('actor')})` },
  { type: 'ai_move_to', title: 'AI MoveTo', pl: 'Idź do (AI)', cat: 'AI', kind: 'flow', kinds: GE_AI_TARGET_KINDS, noConstruction: true, noFunction: true,
    desc: 'Pionek idzie do Target Actor (śledzi go) albo do Destination i omija przeszkody. Po dojściu — On Success, gdy się nie uda (utknął, cel zniknął, przerwano) — On Fail. Pionek bez kontrolera dostaje zwykły AIController.',
    ins: [geX(), geSelf('pawn', 'Pawn'), geP('dest', 'Destination', 'vector', { x: 0, y: 0 }), geP('goal', 'Target Actor', 'actor', null), geP('radius', 'Acceptance Radius', 'float', 5), geP('overlap', 'Stop on Overlap', 'bool', true)],
    outs: [geX('then'), geX('ok', 'On Success'), geX('fail', 'On Fail')],
    gen: (c) => {
      const ok = c.exec('ok');
      const fail = c.exec('fail');
      const then = c.exec('then');
      const fn = (code) => (code ? `() => {\n${geIndent(code)}\n}` : 'null');
      const call = `G.aiMoveTo(${c.in('pawn')}, ${c.in('dest')}, ${c.in('goal')}, ${c.in('radius')}, ${c.in('overlap')}, ${fn(ok)}, ${fn(fail)});`;
      return then ? `${call}\n${then}` : call;
    } },
  { type: 'ai_move_actor', title: 'Move To Actor', pl: 'Idź do aktora (AI Controller)', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS, noConstruction: true,
    desc: 'AI Controller prowadzi pionka do aktora (śledzi go, omija przeszkody). Nie czeka na dojście — sprawdź to węzłem Is Moving albo użyj AI MoveTo.',
    ins: [geX(), geAiTarget(), geP('goal', 'Goal', 'actor', null), geP('radius', 'Acceptance Radius', 'float', 5)], outs: [geX('then')],
    stmt: (c) => `G.aiMoveTo(${c.in('target')}, null, ${c.in('goal')}, ${c.in('radius')}, true, null, null);` },
  { type: 'ai_move_location', title: 'Move To Location', pl: 'Idź do punktu (AI Controller)', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS, noConstruction: true,
    desc: 'AI Controller prowadzi pionka do punktu (omija przeszkody). Nie czeka na dojście.',
    ins: [geX(), geAiTarget(), geP('dest', 'Dest', 'vector', { x: 0, y: 0 }), geP('radius', 'Acceptance Radius', 'float', 5)], outs: [geX('then')],
    stmt: (c) => `G.aiMoveTo(${c.in('target')}, ${c.in('dest')}, null, ${c.in('radius')}, false, null, null);` },
  { type: 'ai_stop_move', title: 'Stop Movement', pl: 'Zatrzymaj ruch AI', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Przerywa Move To / AI MoveTo (AI MoveTo idzie wtedy pinem On Fail).', ins: [geX(), geAiTarget()], outs: [geX('then')], stmt: (c) => `G.aiStopMovement(${c.in('target')});` },
  { type: 'ai_is_moving', title: 'Is Following A Path', pl: 'Czy AI idzie', cat: 'AI', kind: 'pure', kinds: GE_AI_TARGET_KINDS,
    desc: 'Prawda, gdy AI Controller właśnie prowadzi pionka (Move To, AI MoveTo).', ins: [geAiTarget()], outs: [geP('out', 'Return Value', 'bool')], expr: (c) => `!!G.aiOf(${c.in('target')})?.isMoving()` },
  { type: 'ai_set_focus', title: 'Set Focus', pl: 'Patrz na aktora', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Pionek obraca się przodem do aktora i śledzi go wzrokiem, aż do Clear Focus.', ins: [geX(), geAiTarget(), geP('focus', 'New Focus', 'actor', null)], outs: [geX('then')],
    stmt: (c) => `G.aiOf(${c.in('target')})?.setFocus(${c.in('focus')});` },
  { type: 'ai_set_focal', title: 'Set Focal Point', pl: 'Patrz na punkt', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Pionek obraca się przodem do punktu.', ins: [geX(), geAiTarget(), geP('point', 'FP', 'vector', { x: 0, y: 0 })], outs: [geX('then')],
    stmt: (c) => `G.aiOf(${c.in('target')})?.setFocalPoint(${c.in('point')});` },
  { type: 'ai_clear_focus', title: 'Clear Focus', pl: 'Przestań patrzeć', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Wyłącza Set Focus / Set Focal Point.', ins: [geX(), geAiTarget()], outs: [geX('then')], stmt: (c) => `G.aiOf(${c.in('target')})?.clearFocus();` },
  { type: 'ai_get_focus', title: 'Get Focus Actor', pl: 'Na kogo patrzy AI', cat: 'AI', kind: 'pure', kinds: GE_AI_TARGET_KINDS,
    desc: 'Aktor z Set Focus (albo pusty).', ins: [geAiTarget()], outs: [geP('out', 'Return Value', 'actor')], expr: (c) => `(G.aiOf(${c.in('target')})?.getFocusActor() ?? null)` },
  { type: 'ai_stop_logic', title: 'Stop Logic', pl: 'Zatrzymaj Behavior Tree', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Zatrzymuje Behavior Tree (Brain Component) i ruch — np. gdy postać zasnęła. Restart Logic uruchamia drzewo od początku.',
    ins: [geX(), geAiTarget(), geP('reason', 'Reason', 'string', '')], outs: [geX('then')], stmt: (c) => `G.aiOf(${c.in('target')})?.stopLogic(${c.in('reason')});` },
  { type: 'ai_restart_logic', title: 'Restart Logic', pl: 'Uruchom Behavior Tree od nowa', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Uruchamia Behavior Tree od początku (także po Stop Logic). Blackboard zostaje.', ins: [geX(), geAiTarget()], outs: [geX('then')],
    stmt: (c) => `G.aiOf(${c.in('target')})?.restartLogic();` },
  { type: 'ai_possess', title: 'Possess', pl: 'Przejmij pionka', cat: 'AI', kind: 'exec', kinds: ['ai_controller'],
    desc: 'AI Controller zaczyna sterować pionkiem (poprzedni kontroler go puszcza). Wywołuje Event On Possess.',
    ins: [geX(), geAiTarget('Target (AI Controller)'), geP('pawn', 'In Pawn', 'actor', null)], outs: [geX('then')], stmt: (c) => `G.aiPossess(${c.in('target')}, ${c.in('pawn')});` },
  { type: 'ai_unpossess', title: 'Unpossess', pl: 'Puść pionka', cat: 'AI', kind: 'exec', kinds: ['ai_controller'],
    desc: 'AI Controller przestaje sterować pionkiem. Wywołuje Event On Unpossess.', ins: [geX(), geAiTarget('Target (AI Controller)')], outs: [geX('then')],
    stmt: (c) => `G.aiOf(${c.in('target')})?.unpossess();` },
  { type: 'ai_spawn', title: (n) => `Spawn AI From Class (${geClassName(n)})`, pl: 'Stwórz postać z AI', cat: 'AI', kind: 'exec', noConstruction: true,
    desc: 'Tworzy pionka wybranej klasy, daje mu AI Controller (z jego Ustawień klasy albo zwykły) i od razu uruchamia Behavior Tree.',
    props: [{ id: 'cls', name: 'Pawn Class', kind: 'class' }, { id: 'tree', name: 'Behavior Tree', kind: 'choice', placeholder: '— bez drzewa —', options: () => geAiAssetChoices('behavior_tree') }],
    ins: [geX(), geP('loc', 'Location', 'vector', { x: 0, y: 0 })], outs: [geX('then'), geP('actor', 'Return Value', 'actor', null, { local: 'aipawn' })],
    stmt: (c) => `${c.local('actor')} = G.spawnAI(${c.cls('cls')}, ${JSON.stringify(String(c.prop('tree') ?? ''))}, ${c.in('loc')});` },
  // ---------- Blackboard ----------
  ...GE_BB_TYPES.flatMap(([type, label, pin]) => [
    { type: `bb_get_${type}`, title: (n) => `Get Blackboard Value as ${label.split(' ')[0]}${geAiKeyTitle(n)}`, pl: `Odczytaj klucz Blackboardu (${label})`, cat: 'AI', kind: 'pure', kinds: GE_AI_TARGET_KINDS,
      desc: `Wartość klucza typu ${label} z Blackboardu AI Controllera. Target — AI Controller, jego pionek albo (w zadaniu i serwisie) samo zadanie.`,
      props: [geAiKeyProp(type)], check: geAiKeyCheck(type), ins: [geAiTarget()], outs: [geP('out', 'Return Value', pin)],
      expr: (c) => `G.bbGet(${c.in('target')}, ${JSON.stringify(String(c.prop('key') ?? ''))}, '${type}')` },
    { type: `bb_set_${type}`, title: (n) => `Set Blackboard Value as ${label.split(' ')[0]}${geAiKeyTitle(n)}`, pl: `Zapisz klucz Blackboardu (${label})`, cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
      desc: `Zapisuje wartość klucza typu ${label} w Blackboardzie. Behavior Tree od razu to widzi (dekoratory Blackboard z Observer Aborts).`,
      props: [geAiKeyProp(type)], check: geAiKeyCheck(type),
      ins: [geX(), geAiTarget(), geP('value', 'Value', pin, type === 'vector' ? { x: 0, y: 0 } : type === 'bool' ? false : type === 'string' ? '' : type === 'object' ? null : 0)], outs: [geX('then')],
      stmt: (c) => `G.bbSet(${c.in('target')}, ${JSON.stringify(String(c.prop('key') ?? ''))}, ${c.in('value')});` }
  ]),
  { type: 'bb_clear', title: (n) => `Clear Blackboard Value${geAiKeyTitle(n)}`, pl: 'Wyczyść klucz Blackboardu', cat: 'AI', kind: 'exec', kinds: GE_AI_TARGET_KINDS,
    desc: 'Czyści klucz (aktor i wektor — pusty, liczba — 0, bool — fałsz). Dekorator „Is Not Set” zacznie być spełniony.',
    props: [geAiKeyProp(null)], check: geAiKeyCheck(null), ins: [geX(), geAiTarget()], outs: [geX('then')],
    stmt: (c) => `G.bbClear(${c.in('target')}, ${JSON.stringify(String(c.prop('key') ?? ''))});` },
  { type: 'bb_is_set', title: (n) => `Is Blackboard Value Set${geAiKeyTitle(n)}`, pl: 'Czy klucz Blackboardu jest ustawiony', cat: 'AI', kind: 'pure', kinds: GE_AI_TARGET_KINDS,
    desc: 'Prawda, gdy klucz jest ustawiony (jak „Is Set” w dekoratorze Blackboard).',
    props: [geAiKeyProp(null)], check: geAiKeyCheck(null), ins: [geAiTarget()], outs: [geP('out', 'Return Value', 'bool')],
    expr: (c) => `G.bbIsSet(${c.in('target')}, ${JSON.stringify(String(c.prop('key') ?? ''))})` }
];
GE_NODE_LIST.push(...GE_AI_NODES);
GE_AI_NODES.forEach((def) => {
  GE_NODES[def.type] = def;
  if (def.noConstruction) GE_NO_CONSTRUCTION.add(def.type);
  if (def.noFunction) GE_NO_FUNCTION.add(def.type);
});
// Zadania i serwisy nie stoją na poziomie: nie mają BeginPlay, Tick ani klawiszy (zamiast nich zdarzenia AI).
['ev_begin', 'ev_tick', 'ev_key', 'ev_any_key', 'ev_input_action'].forEach((type) => {
  if (GE_NODES[type]) GE_NODES[type].notKinds = [...(GE_NODES[type].notKinds ?? []), 'bt_task', 'bt_service'];
});

// Gotowe węzły w menu prawego przycisku: klucze Blackboardów i Behavior Tree projektu.
function geAiMenuEntries(bp) {
  if (!GE_AI_TARGET_KINDS.includes(geKind(bp))) return [];
  const items = [];
  const add = (label, ue, type, props) => {
    if ((geMode() === 'construction' && GE_NO_CONSTRUCTION.has(type)) || (geCurFn() && GE_NO_FUNCTION.has(type))) return;
    items.push({ cat: 'AI', label, ue, node: { type, props, values: {} } });
  };
  const seen = new Set();
  geOfKind('blackboard').forEach((b) => b.bb.keys.forEach((k) => {
    if (seen.has(k.name + ':' + k.type)) return;
    seen.add(k.name + ':' + k.type);
    const t = geBbLabel(k.type).split(' ')[0];
    add(`Get Blackboard Value as ${t} (${k.name})`, `Odczytaj ${k.name} z Blackboardu`, `bb_get_${k.type}`, { key: k.name });
    add(`Set Blackboard Value as ${t} (${k.name})`, `Zapisz ${k.name} w Blackboardzie`, `bb_set_${k.type}`, { key: k.name });
    add(`Clear Blackboard Value (${k.name})`, `Wyczyść ${k.name}`, 'bb_clear', { key: k.name });
  }));
  geOfKind('behavior_tree').forEach((b) => add(`Run Behavior Tree (${b.name})`, `Uruchom ${b.name}`, 'ai_run_bt', { tree: b.id }));
  return items;
}

// ---------- Przeglądarka zawartości: nowe zasoby, miniatury, odwołania ----------

Object.assign(GE_NEW_ASSET, {
  ai_controller: {
    title: 'Nowy AI Controller', name: 'AIC_NowyWrog',
    text: 'AI Controller to „mózg”, który steruje postacią zamiast gracza. Zwykle w <b>Event On Possess</b> uruchamia <b>Behavior Tree</b>. Podaj nazwę (zwyczajowo z przedrostkiem AIC_).',
    done: 'W klasie postaci wybierz go w Ustawieniach klasy › AI › AI Controller Class.'
  },
  blackboard: {
    title: 'Nowy Blackboard', name: 'BB_NowyWrog',
    text: 'Blackboard to pamięć AI: nazwane klucze, np. <i>TargetActor</i> (kogo gonię) albo <i>HomeLocation</i> (gdzie mieszkam). Podaj nazwę (zwyczajowo z przedrostkiem BB_).',
    done: 'Kliknij go dwukrotnie i dodaj klucze. Potem wybierz go w Behavior Tree.'
  },
  behavior_tree: {
    title: 'Nowy Behavior Tree', name: 'BT_NowyWrog',
    text: 'Behavior Tree to drzewo decyzji AI: od góry (Root), od lewej do prawej — Selector („albo”), Sequence („i”) i zadania (Move To, Wait…). Podaj nazwę (zwyczajowo z przedrostkiem BT_).',
    done: 'Kliknij go dwukrotnie, wybierz Blackboard i przeciągnij z dolnego brzegu Root, żeby dodać pierwszy węzeł.'
  },
  bt_task: {
    title: 'Nowe zadanie Behavior Tree', name: 'BTT_NoweZadanie',
    text: 'Własne zadanie dla Behavior Tree (BTTask_BlueprintBase): w <b>Event Receive Execute AI</b> robi swoje, a na końcu woła <b>Finish Execute</b>. Podaj nazwę (zwyczajowo z przedrostkiem BTT_).',
    done: 'Dodasz je w Behavior Tree: prawy przycisk › Zadania z Blueprintów.'
  },
  bt_service: {
    title: 'Nowy serwis Behavior Tree', name: 'BTS_NowySerwis',
    text: 'Serwis (BTService_BlueprintBase) działa w tle gałęzi drzewa co kilka chwil (<b>Event Receive Tick AI</b>) — np. sprawdza, czy widać gracza, i zapisuje to w Blackboardzie. Podaj nazwę (zwyczajowo z przedrostkiem BTS_).',
    done: 'Przypniesz go w Behavior Tree: prawy przycisk na węźle › Dodaj serwis.'
  }
});

// Po utworzeniu: gotowe zdarzenia i jedyny pasujący zasób z projektu (jak szablony nowych klas w Unreal Engine).
function geAiCreated(bp) {
  const kind = geKind(bp);
  const g = geGraph(bp);
  if (kind === 'ai_controller') {
    const trees = geOfKind('behavior_tree');
    const ev = g.add('ev_ai_possess', 64, 64);
    const run = g.add('ai_run_bt', 400, 64, trees.length === 1 ? { tree: trees[0].id } : {});
    g.link(ev, 'then', run);
    g.add('ev_begin', 64, 260);
  }
  if (kind === 'bt_task') {
    const ev = g.add('ev_bt_execute', 64, 64);
    g.link(ev, 'then', g.add('bt_finish', 460, 64));
    g.add('ev_bt_tick', 64, 260);
  }
  if (kind === 'bt_service') {
    g.add('ev_bt_activation', 64, 64);
    g.add('ev_bt_tick', 64, 240);
  }
  if (kind === 'behavior_tree') {
    const bbs = geOfKind('blackboard');
    if (bbs.length === 1) bp.bt.blackboard = bbs[0].id;
  }
}

function geAiUses(b, id) {
  const kind = geKind(b);
  if (kind === 'behavior_tree') {
    const t = b.bt;
    if (t.blackboard === id) return true;
    const refs = (x) => x.props?.cls === id || x.props?.tree === id;
    return t.nodes.some((n) => refs(n) || n.services.some(refs));
  }
  if (b.defaults?.aiController === id && kind === 'actor') return true;
  return (b.graph ? geGraphs(b) : []).some((g) => g.nodes.some((n) => (n.type === 'ai_run_bt' || n.type === 'ai_spawn') && n.props?.tree === id
    || (n.type === 'ai_use_bb' && n.props?.bb === id)));
}

// Usunięty zasób: drzewa, klasy i węzły tracą do niego odwołanie.
function geAiForget(b, id) {
  if (b.bt) {
    if (b.bt.blackboard === id) b.bt.blackboard = null;
    const clear = (x) => {
      if (x.props?.cls === id) x.props.cls = null;
      if (x.props?.tree === id) x.props.tree = null;
    };
    b.bt.nodes.forEach((n) => {
      clear(n);
      n.services.forEach(clear);
    });
  }
  if (b.defaults?.aiController === id) b.defaults.aiController = null;
}

function geAiDrawThumb(ctx, bp, W, H) {
  const badge = {
    blackboard: ['#1d2a44', '#9db8ff', 'BB', () => `${bp.bb.keys.length} kluczy`],
    behavior_tree: ['#183a20', '#9fe39a', 'BT', () => `${bp.bt.nodes.length} węzłów`],
    ai_controller: ['#173a36', '#8fe0d4', 'AIC', () => 'AI Controller'],
    bt_task: ['#2d1c4a', '#c9a8ff', 'BTT', () => 'Task'],
    bt_service: ['#123a35', '#86e0cf', 'BTS', () => 'Service']
  }[geKind(bp)];
  if (!badge) return false;
  geZdBadge(ctx, W, H, badge[0], badge[1], badge[2], badge[3]());
  return true;
}

// ---------- Edytor Blackboardu ----------

GE_ASSET_TABS.push('blackboard', 'behavior_tree');
GE_ASSET_VIEW_TITLE.blackboard = 'Klucze Blackboardu (Keys)';
GE_ASSET_VIEW_TITLE.behavior_tree = 'Behavior Tree';
GE_DATA_PAGES.blackboard = geAiBbPage;
GE_DATA_PAGES.behavior_tree = geAiBtPage;

function geAiBbPage(bp, view, details) {
  const keys = bp.bb.keys;
  const rows = keys.map((k) => `<div class="ge-bb-row" style="--kc:${geBbColor(k.type)}">
      <span class="ge-bb-dot" aria-hidden="true"></span>
      ${geText('ai-bbkey', 'name', k.name, `data-id="${k.id}" aria-label="Nazwa klucza" class="ge-bb-name"`)}
      ${geSelect('ai-bbkey', 'type', k.type, GE_BB_TYPES.map(([t, l]) => [t, l]), `data-id="${k.id}" aria-label="Typ klucza"`)}
      ${geText('ai-bbkey', 'desc', k.desc, `data-id="${k.id}" aria-label="Opis klucza" placeholder="Opis (do czego służy)" class="ge-bb-desc"`)}
      <button type="button" class="ge-mini ge-danger" data-ge="ai-bb-del" data-id="${k.id}" aria-label="Usuń klucz ${geEsc(k.name)}">Usuń</button>
    </div>`).join('');
  view.innerHTML = `<div class="ge-bb">
    <div class="ge-mb-head"><span>Keys</span><button type="button" class="ge-mb-add" data-ge="ai-bb-add" title="Nowy klucz" aria-label="Nowy klucz">＋</button></div>
    ${rows || '<p class="ge-empty">Brak kluczy — kliknij ＋ i wybierz typ. Na start przydadzą się <i>TargetActor</i> (Object) i <i>HomeLocation</i> (Vector).</p>'}
  </div>`;
  const users = geOfKind('behavior_tree').filter((b) => b.bt.blackboard === bp.id);
  details.innerHTML = `<p class="ge-det-note"><b>Blackboard</b> to pamięć AI — tablica, na której AI Controller zapisuje, co wie: kogo goni, dokąd idzie, czy słyszał hałas. Behavior Tree czyta te klucze w dekoratorach i zadaniach (np. <i>Move To › TargetActor</i>).</p>
    ${geCat('Typy kluczy', `<ul class="ge-doc-list">${GE_BB_TYPES.map(([t, l]) => `<li><b style="color:${geBbColor(t)}">●</b> <b>${geEsc(l)}</b> — ${{ bool: 'tak / nie (np. WidziGracza)', int: 'liczba całkowita (np. Amunicja)', float: 'liczba (np. CzasCzekania)', string: 'tekst (np. Nastroj)', vector: 'punkt X, Y (np. HomeLocation)', object: 'aktor (np. TargetActor)' }[t]}</li>`).join('')}</ul>`)}
    ${geCat('Używany przez', users.map(geUserRow).join('') || '<p class="ge-hint">Żaden Behavior Tree go jeszcze nie używa.</p>')}
    <div class="ge-det-actions"><button type="button" data-ge="ai-docs">📖 Poradnik: AI</button></div>`;
}

async function geAiBbAddKey(bp, anchor) {
  geMenu(anchor, [{ heading: 'Nowy klucz — typ' }, ...GE_BB_TYPES.map(([t, l]) => ({
    label: l, icon: `<b style="color:${geBbColor(t)}">●</b>`,
    action: () => geChange(() => {
      const base = { bool: 'NowyBool', int: 'NowyInt', float: 'NowyFloat', string: 'NowyString', vector: 'NowyVector', object: 'NowyObject' }[t];
      bp.bb.keys.push({ id: 'k' + bp.bb.nextId++, name: geUniqueName(base, bp.bb.keys.map((k) => k.name)), type: t, desc: '' });
    }, { only: ['details', 'drawer'] })
  }))]);
}

// Nowa nazwa klucza: węzły Blueprintów z tą nazwą też ją dostają (jeśli żaden inny Blackboard nie ma starej).
function geAiRenameKey(bp, k, name) {
  const next = GE_RT.ident(name || k.name);
  if (next === k.name) return;
  const unique = geUniqueName(next, bp.bb.keys.filter((x) => x !== k).map((x) => x.name));
  const old = k.name;
  k.name = unique;
  const elsewhere = geOfKind('blackboard').some((b) => b !== bp && b.bb.keys.some((x) => x.name === old));
  if (elsewhere) return;
  geAllBlueprints(ge.project).forEach((b) => (b.graph ? geGraphs(b) : []).forEach((g) => g.nodes.forEach((n) => {
    if (/^bb_/.test(n.type) && n.props?.key === old) {
      n.props.key = unique;
      ge.dirty.add(b.id);
    }
  })));
}

// ---------- Edytor Behavior Tree ----------

function geAiBtPage(bp, view, details) {
  const sel = geBtSel(bp);
  if (sel && sel.kind !== 'root' && !geBtItem(bp.bt, sel)) geAiUi().sel[bp.id] = null;
  if (!view.querySelector('.ge-bt')) {
    view.innerHTML = `<div class="ge-bt" tabindex="0" aria-label="Behavior Tree. Prawy przycisk dodaje węzeł, przeciągnięcie z dolnego brzegu węzła łączy go z dzieckiem.">
      <div class="ge-bt-world"><svg class="ge-bt-wires" width="1" height="1" aria-hidden="true"></svg><div class="ge-bt-nodes"></div></div>
      <div class="ge-crumbs"><b>${geEsc(bp.name)}</b> › Behavior Tree</div>
      <div class="ge-bt-tip">Prawy przycisk — nowy węzeł · przeciągnij z <b>dolnego brzegu</b> — dziecko · prawy na węźle — dekorator / serwis · Home — cały widok</div>
      <div class="ge-bt-tools"><button type="button" class="ge-mini" data-ge="ai-bt-fit" title="Pokaż całe drzewo (Home)">⤢ Cały widok</button><button type="button" class="ge-mini" data-ge="ai-bt-layout" title="Ułóż węzły w równe rzędy">⇅ Ułóż drzewo</button></div>
      <div class="ge-watermark" aria-hidden="true">BEHAVIOR TREE</div>
    </div>`;
    const el = view.querySelector('.ge-bt');
    el.addEventListener('pointerdown', geBtDown);
    el.addEventListener('pointermove', geBtMove);
    el.addEventListener('pointerup', geBtUp);
    el.addEventListener('pointercancel', geBtUp);
    el.addEventListener('dblclick', geBtDblClick);
    el.addEventListener('wheel', geBtWheel, { passive: false });
    el.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    const first = !ge.graphViews[geGraphKey()];
    geBtRender(bp);
    if (first) requestAnimationFrame(() => geBtFit());
  } else geBtRender(bp);
  details.innerHTML = geBtDetailsHtml(bp);
}

function geBtApplyView() {
  const el = ge.root.querySelector('.ge-bt');
  if (!el) return;
  const v = geGraphView();
  el.querySelector('.ge-bt-world').style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.zoom})`;
  const minor = GE_SNAP * v.zoom;
  const major = GE_SNAP * 8 * v.zoom;
  el.style.backgroundSize = `${major}px ${major}px, ${major}px ${major}px, ${minor}px ${minor}px, ${minor}px ${minor}px`;
  el.style.backgroundPosition = `${v.x}px ${v.y}px`;
}

function geBtRender(bp) {
  const root = ge.root.querySelector('.ge-bt');
  if (!root || geKind(bp) !== 'behavior_tree') return;
  const bt = bp.bt;
  const project = ge.project;
  const sel = geBtSel(bp);
  const order = geBtOrder(bt);
  const problems = geBtProblems(project, bp);
  const isSel = (kind, id) => (sel?.kind === kind && sel.id === id ? ' is-selected' : '');
  const abortIc = { self: '⤴ Self', lower: '⤵ Lower', both: '⇅ Both' };
  const decHtml = (n) => n.decorators.map((d) => {
    const def = GE_BT_DECORATORS[d.type];
    const sum = geBtSummary(project, bt, d, def);
    return `<div class="ge-bt-dec${isSel('dec', d.id)}" data-sub="dec" data-sid="${d.id}"><b>${geEsc(def.label)}</b>${d.props.inverse ? ' <span class="ge-bt-inv">NOT</span>' : ''}${sum ? `<span>${sum}</span>` : ''}${def.cond && d.props.abort && d.props.abort !== 'none' ? `<em>${abortIc[d.props.abort]}</em>` : ''}</div>`;
  }).join('');
  const svcHtml = (n) => n.services.map((s) => {
    const def = GE_BT_SERVICES[s.type];
    const title = s.type === 'bp_service' ? geAiClassName(s.props.cls) ?? '(wybierz serwis)' : def.label;
    const sum = geBtSummary(project, bt, s, def);
    return `<div class="ge-bt-svc${isSel('svc', s.id)}" data-sub="svc" data-sid="${s.id}"><b>⟳ ${geEsc(title)}</b><span>${sum ? `${sum} · ` : ''}co ${Number(s.props.interval) || 0} s${Number(s.props.deviation) ? ` ± ${Number(s.props.deviation)}` : ''}</span></div>`;
  }).join('');
  const nodes = bt.nodes.map((n) => {
    const def = GE_BT_NODES[n.type];
    const comp = def.cat === 'composite';
    const bad = problems.some((p) => p.id === n.id && !p.warn);
    const sum = geBtSummary(project, bt, n, def);
    const title = geBtNodeTitle(n);
    return `<div class="ge-bt-node is-${comp ? 'composite' : 'task'}${n.type === 'bp_task' ? ' is-bp' : ''}${n.type === 'run_bt' ? ' is-sub' : ''}${order.has(n.id) ? '' : ' is-orphan'}${bad ? ' is-bad' : ''}${isSel('node', n.id)}" data-bt="${n.id}" style="left:${n.x}px;top:${n.y}px">
      <div class="ge-bt-pin is-in" data-pin="in" title="Przeciągnij do rodzica (Selector, Sequence…)"></div>
      ${decHtml(n)}
      <div class="ge-bt-main" data-sub="node"><span class="ge-bt-ic">${def.icon}</span><div class="ge-bt-txt"><b>${geEsc(title)}</b>${n.name ? `<small>${geEsc(n.name)}</small>` : ''}${sum ? `<span>${sum}</span>` : ''}</div>${order.has(n.id) ? `<i class="ge-bt-order">${order.get(n.id)}</i>` : ''}</div>
      ${svcHtml(n)}
      ${comp ? '<div class="ge-bt-pin is-out" data-pin="out" title="Przeciągnij do dziecka albo w puste miejsce"></div>' : ''}
    </div>`;
  });
  nodes.unshift(`<div class="ge-bt-node is-root${sel?.kind === 'root' ? ' is-selected' : ''}" data-bt="root" style="left:${bt.rootX}px;top:${bt.rootY}px">
    <div class="ge-bt-main" data-sub="root"><span class="ge-bt-ic">🌳</span><div class="ge-bt-txt"><b>ROOT</b><span>${geEsc(geBtBb(project, bt)?.name ?? '(bez Blackboardu)')}</span></div></div>
    <div class="ge-bt-pin is-out" data-pin="out" title="Przeciągnij do pierwszego węzła drzewa"></div>
  </div>`);
  root.querySelector('.ge-bt-nodes').innerHTML = nodes.join('');
  geBtApplyView();
  geBtDrawWires();
}

function geBtBox(id) {
  const el = ge.root.querySelector(`.ge-bt-nodes [data-bt="${id}"]`);
  if (!el) return null;
  const x = parseFloat(el.style.left) || 0;
  const y = parseFloat(el.style.top) || 0;
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function geBtDrawWires() {
  const svg = ge.root.querySelector('.ge-bt-wires');
  const bp = geCurBp();
  if (!svg || geKind(bp) !== 'behavior_tree') return;
  const bt = bp.bt;
  const parts = [];
  const wire = (A, B, cls = '') => {
    const x1 = A.x + A.w / 2;
    const y1 = A.y + A.h;
    const x2 = B.x + B.w / 2;
    const y2 = B.y;
    const my = (y1 + y2) / 2;
    parts.push(`<path class="ge-bt-wire${cls}" d="M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}" />`);
  };
  const rootBox = geBtBox('root');
  const first = bt.root && geBtBox(bt.root);
  if (rootBox && first) wire(rootBox, first);
  bt.nodes.forEach((n) => {
    const A = geBtBox(n.id);
    n.children.forEach((c) => {
      const B = geBtBox(c);
      if (A && B) wire(A, B);
    });
  });
  const t = ge.btTemp;
  const from = t && geBtBox(t.id);
  if (from) {
    const x1 = from.x + from.w / 2;
    const y1 = t.dir === 'out' ? from.y + from.h : from.y;
    parts.push(`<path class="ge-bt-wire is-temp" d="M ${x1} ${y1} L ${t.x} ${t.y}" />`);
  }
  svg.innerHTML = parts.join('');
}

const geBtPoint = (event) => {
  const r = ge.root.querySelector('.ge-bt').getBoundingClientRect();
  const v = geGraphView();
  return { x: (event.clientX - r.left - v.x) / v.zoom, y: (event.clientY - r.top - v.y) / v.zoom };
};

function geBtSelect(bp, sel) {
  geAiUi().sel[bp.id] = sel;
  geBtRender(bp);
  const details = ge.root.querySelector('.ge-asset-details-body');
  if (details) details.innerHTML = geBtDetailsHtml(bp);
}

function geBtDown(event) {
  const root = event.currentTarget;
  if (event.target.closest('input, select, textarea, button')) return;
  geCloseMenu();
  root.focus({ preventScroll: true });
  const bp = geCurBp();
  const bt = bp.bt;
  const v = geGraphView();
  const nodeEl = event.target.closest('.ge-bt-node');
  root.setPointerCapture(event.pointerId);
  ge.btDrag = null;
  if (event.button === 0 && nodeEl) {
    const id = nodeEl.dataset.bt;
    const pin = event.target.closest('[data-pin]')?.dataset.pin;
    if (pin) {
      ge.btDrag = { mode: 'link', id, dir: pin };
      return;
    }
    const sub = event.target.closest('[data-sub]');
    const kind = id === 'root' ? 'root' : sub?.dataset.sub ?? 'node';
    geBtSelect(bp, kind === 'root' ? { kind: 'root', id: 'root' } : kind === 'node' ? { kind: 'node', id, node: id } : { kind, id: sub.dataset.sid, node: id });
    const o = id === 'root' ? { x: bt.rootX, y: bt.rootY } : geBtNode(bt, id);
    ge.btDrag = { mode: 'move', id, cx: event.clientX, cy: event.clientY, ox: o.x, oy: o.y, moved: false };
    return;
  }
  if (event.button === 0 && geBtSel(bp)) geBtSelect(bp, null);
  ge.btDrag = { mode: 'pan', cx: event.clientX, cy: event.clientY, vx: v.x, vy: v.y, moved: false, button: event.button };
}

function geBtMove(event) {
  const d = ge.btDrag;
  if (!d) return;
  const bp = geCurBp();
  const bt = bp.bt;
  const v = geGraphView();
  const dx = event.clientX - d.cx;
  const dy = event.clientY - d.cy;
  if (d.mode === 'pan') {
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    v.x = d.vx + dx;
    v.y = d.vy + dy;
    geBtApplyView();
  } else if (d.mode === 'move') {
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 3) return;
      d.moved = true;
      geSnapshot();
    }
    const x = geSnap(d.ox + dx / v.zoom, 8);
    const y = geSnap(d.oy + dy / v.zoom, 8);
    if (d.id === 'root') Object.assign(bt, { rootX: x, rootY: y });
    else Object.assign(geBtNode(bt, d.id), { x, y });
    const el = ge.root.querySelector(`.ge-bt-nodes [data-bt="${d.id}"]`);
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    geBtDrawWires();
  } else if (d.mode === 'link') {
    ge.btTemp = { id: d.id, dir: d.dir, ...geBtPoint(event) };
    geBtDrawWires();
  }
}

function geBtUp(event) {
  const d = ge.btDrag;
  ge.btDrag = null;
  const root = ge.root.querySelector('.ge-bt');
  if (root?.hasPointerCapture?.(event.pointerId)) root.releasePointerCapture(event.pointerId);
  if (!d) return;
  const bp = geCurBp();
  const bt = bp.bt;
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  if (d.mode === 'move' && d.moved) {
    // Kolejność dzieci rodzica wynika z położenia — po przesunięciu liczy się od nowa.
    const parent = d.id === 'root' ? null : geBtParent(bt, d.id);
    if (parent && parent !== 'root') geBtSortKids(bt, parent);
    geScheduleSave();
    geBtRender(bp);
  }
  if (d.mode === 'link') {
    ge.btTemp = null;
    const target = hit?.closest('.ge-bt-node')?.dataset.bt;
    if (target && target !== d.id) {
      const [parent, child] = d.dir === 'out' ? [d.id, target] : [target, d.id];
      if (child === 'root') geBtDrawWires();
      else geBtConnect(bp, parent, child);
    } else if (!target && hit?.closest('.ge-bt') && d.dir === 'out') {
      // Kabel puszczony w pustym miejscu: menu nowego węzła, od razu podpiętego (jak w Unreal Engine).
      geBtAddMenu(event, geBtPoint(event), d.id);
      geBtDrawWires();
    } else geBtDrawWires();
  }
  if (d.mode === 'pan' && d.button === 2 && !d.moved) geBtContextMenu(event, hit);
}

function geBtConnect(bp, parent, child) {
  const bt = bp.bt;
  const p = parent === 'root' ? null : geBtNode(bt, parent);
  if (parent !== 'root' && !geBtIsComposite(p)) {
    geLog('Dzieci mogą mieć tylko Selector, Sequence i Simple Parallel — zadanie jest liściem drzewa.', 'warn');
    geBtDrawWires();
    return;
  }
  if (geBtIsAncestor(bt, child, parent === 'root' ? null : parent)) {
    geLog('Tak się nie da — węzeł byłby swoim własnym przodkiem (pętla).', 'warn');
    geBtDrawWires();
    return;
  }
  geChange(() => geBtSetParent(bt, child, parent), { only: ['details'] });
}

function geBtWheel(event) {
  event.preventDefault();
  const v = geGraphView();
  const r = event.currentTarget.getBoundingClientRect();
  const sx = event.clientX - r.left;
  const sy = event.clientY - r.top;
  const wx = (sx - v.x) / v.zoom;
  const wy = (sy - v.y) / v.zoom;
  v.zoom = Math.min(1.5, Math.max(0.25, v.zoom * Math.pow(1.0015, -event.deltaY)));
  v.x = sx - wx * v.zoom;
  v.y = sy - wy * v.zoom;
  geBtApplyView();
}

// Dwuklik: zadanie / serwis z Blueprintu albo poddrzewo — otwiera jego zasób.
function geBtDblClick(event) {
  const bp = geCurBp();
  const nodeEl = event.target.closest('.ge-bt-node');
  if (!nodeEl || nodeEl.dataset.bt === 'root') return;
  const n = geBtNode(bp.bt, nodeEl.dataset.bt);
  const sub = event.target.closest('[data-sub]');
  const svc = sub?.dataset.sub === 'svc' ? n.services.find((s) => s.id === sub.dataset.sid) : null;
  const id = svc ? svc.props.cls : n.type === 'bp_task' ? n.props.cls : n.type === 'run_bt' ? n.props.tree : null;
  if (id && geBp(id)) geOpenTab(id);
}

function geBtNewNode(bt, type, p, extra = {}) {
  const def = GE_BT_NODES[type];
  const n = {
    id: 'n' + bt.nextId++, type, x: geSnap(p.x - 90, 8), y: geSnap(p.y, 8), name: '',
    props: geAiPropsDefaults(def.props, extra.props), decorators: [], services: [], children: []
  };
  // Pierwszy pasujący klucz Blackboardu od razu wybrany (np. Move To › TargetActor).
  const bb = geBtBb(ge.project, bt);
  (def.props ?? []).forEach((pr) => {
    if (pr.kind === 'key' && !n.props[pr.id]) n.props[pr.id] = bb?.bb.keys.find((k) => !pr.types || pr.types.includes(k.type))?.id ?? '';
  });
  bt.nodes.push(n);
  return n;
}

// Menu nowego węzła w punkcie p; parent — węzeł, z którego wyciągnięto kabel (nowy węzeł zostaje jego dzieckiem).
function geBtAddMenu(event, p, parent = null) {
  const bp = geCurBp();
  const bt = bp.bt;
  const at = { x: event.clientX, y: event.clientY };
  const add = (type, props = {}) => geChange(() => {
    const n = geBtNewNode(bt, type, p, { props });
    if (parent) geBtSetParent(bt, n.id, parent);
    else if (!bt.root) geBtSetParent(bt, n.id, 'root');
    geAiUi().sel[bp.id] = { kind: 'node', id: n.id, node: n.id };
  }, { only: ['details'] });
  const entry = (type) => ({ label: `${GE_BT_NODES[type].icon} ${GE_BT_NODES[type].label}`, action: () => add(type) });
  const tasks = geOfKind('bt_task');
  geMenu(at, [
    { heading: 'Composites' }, entry('selector'), entry('sequence'), entry('parallel'),
    '-', { heading: 'Tasks' }, ...['move_to', 'move_direct', 'wait', 'wait_bb', 'rotate_to', 'play_sound', 'run_bt', 'finish'].map(entry),
    '-', { heading: 'Zadania z Blueprintów (BTT_)' },
    ...tasks.map((t) => ({ label: `🟪 ${t.name}`, action: () => add('bp_task', { cls: t.id }) })),
    { label: '＋ Nowe zadanie (Blueprint)…', action: () => geAiNewClassFor(bp, 'bt_task', (cls) => add('bp_task', { cls: cls.id })) }
  ], { search: 'Szukaj węzła…' });
}

function geBtContextMenu(event, hit) {
  const bp = geCurBp();
  const bt = bp.bt;
  const at = { x: event.clientX, y: event.clientY };
  const nodeEl = hit?.closest('.ge-bt-node');
  if (!nodeEl) {
    geBtAddMenu(event, geBtPoint(event));
    return;
  }
  const id = nodeEl.dataset.bt;
  if (id === 'root') {
    geBtSelect(bp, { kind: 'root', id: 'root' });
    geMenu(at, [{ label: 'Odłącz dziecko Root', disabled: !bt.root, action: () => geChange(() => { bt.root = null; }, { only: ['details'] }) }]);
    return;
  }
  const n = geBtNode(bt, id);
  const sub = hit.closest('[data-sub]');
  if (sub && (sub.dataset.sub === 'dec' || sub.dataset.sub === 'svc')) {
    const kind = sub.dataset.sub;
    const sid = sub.dataset.sid;
    geBtSelect(bp, { kind, id: sid, node: id });
    const list = kind === 'dec' ? n.decorators : n.services;
    const i = list.findIndex((x) => x.id === sid);
    geMenu(at, [
      { label: '↑ Wyżej', disabled: i <= 0, action: () => geChange(() => list.splice(i - 1, 0, list.splice(i, 1)[0]), { only: ['details'] }) },
      { label: '↓ Niżej', disabled: i >= list.length - 1, action: () => geChange(() => list.splice(i + 1, 0, list.splice(i, 1)[0]), { only: ['details'] }) },
      { label: kind === 'dec' ? 'Usuń dekorator' : 'Usuń serwis', key: 'Delete', action: () => geBtDeleteSel(bp) }
    ]);
    return;
  }
  geBtSelect(bp, { kind: 'node', id, node: id });
  geMenu(at, [
    ...geBtSubItems(bp, n, 'dec'), '-', ...geBtSubItems(bp, n, 'svc'), '-',
    { label: 'Odłącz od rodzica', disabled: !geBtParent(bt, id), action: () => geChange(() => {
      const p = geBtParent(bt, id);
      if (p === 'root') bt.root = null;
      else if (p) geBtNode(bt, p).children = geBtNode(bt, p).children.filter((c) => c !== id);
    }, { only: ['details'] }) },
    { label: 'Duplikuj', key: 'Ctrl+D', action: () => geBtDuplicate(bp) },
    { label: 'Usuń', key: 'Delete', action: () => geBtDeleteSel(bp) }
  ]);
}

// Pozycje „Dodaj dekorator” / „Dodaj serwis” dla węzła n.
function geBtSubItems(bp, n, what) {
  const bt = bp.bt;
  const add = (type, props = {}) => geChange(() => {
    const defs = what === 'dec' ? GE_BT_DECORATORS : GE_BT_SERVICES;
    const base = what === 'dec' ? { abort: 'none', inverse: false } : { interval: 0.5, deviation: 0.1 };
    const item = { id: (what === 'dec' ? 'd' : 's') + bt.nextId++, type, props: geAiPropsDefaults(defs[type].props, { ...base, ...props }) };
    const bb = geBtBb(ge.project, bt);
    (defs[type].props ?? []).forEach((pr) => {
      if (pr.kind === 'key' && !item.props[pr.id]) item.props[pr.id] = bb?.bb.keys.find((k) => !pr.types || pr.types.includes(k.type))?.id ?? '';
    });
    if (type === 'blackboard' || type === 'conditional_loop') item.props.op = GE_BT_OPS[geBtOpGroup(geBtKeyOf(ge.project, bt, item.props.key)?.type)][0][0];
    (what === 'dec' ? n.decorators : n.services).push(item);
    geAiUi().sel[bp.id] = { kind: what, id: item.id, node: n.id };
  }, { only: ['details'] });
  if (what === 'dec') {
    return [{ heading: 'Dodaj dekorator (Decorator)' }, ...Object.entries(GE_BT_DECORATORS).map(([type, d]) => ({ label: `◆ ${d.full ?? d.label}`, action: () => add(type) }))];
  }
  return [{ heading: 'Dodaj serwis (Service)' }, { label: `⟳ ${GE_BT_SERVICES.default_focus.label}`, action: () => add('default_focus') },
    ...geOfKind('bt_service').map((s) => ({ label: `🟩 ${s.name}`, action: () => add('bp_service', { cls: s.id }) })),
    { label: '＋ Nowy serwis (Blueprint)…', action: () => geAiNewClassFor(bp, 'bt_service', (cls) => add('bp_service', { cls: cls.id })) }];
}

function geBtDeleteSel(bp) {
  const bt = bp.bt;
  const sel = geBtSel(bp);
  if (!sel || sel.kind === 'root') return;
  geChange(() => {
    const n = geBtNode(bt, sel.node ?? sel.id);
    if (!n) return;
    if (sel.kind === 'dec') n.decorators = n.decorators.filter((d) => d.id !== sel.id);
    else if (sel.kind === 'svc') n.services = n.services.filter((s) => s.id !== sel.id);
    else {
      // Dzieci usuniętego węzła zostają w grafie bez rodzica (jak w Unreal Engine).
      const p = geBtParent(bt, n.id);
      if (p === 'root') bt.root = null;
      else if (p) geBtNode(bt, p).children = geBtNode(bt, p).children.filter((c) => c !== n.id);
      bt.nodes = bt.nodes.filter((x) => x !== n);
    }
    geAiUi().sel[bp.id] = null;
  }, { only: ['details'] });
}

function geBtDuplicate(bp) {
  const bt = bp.bt;
  const sel = geBtSel(bp);
  const n = sel?.kind === 'node' && geBtNode(bt, sel.id);
  if (!n) return;
  geChange(() => {
    const copy = JSON.parse(JSON.stringify(n));
    copy.id = 'n' + bt.nextId++;
    copy.x += 32;
    copy.y += 32;
    copy.children = [];
    copy.decorators.forEach((d) => { d.id = 'd' + bt.nextId++; });
    copy.services.forEach((s) => { s.id = 's' + bt.nextId++; });
    bt.nodes.push(copy);
    const p = geBtParent(bt, n.id);
    if (p && p !== 'root') geBtSetParent(bt, copy.id, p);
    geAiUi().sel[bp.id] = { kind: 'node', id: copy.id, node: copy.id };
  }, { only: ['details'] });
}

function geAiHandleKey(event, del, mod, k) {
  const bp = geCurBp();
  if (geKind(bp) !== 'behavior_tree' || event.target.closest?.('input, select, textarea')) return false;
  if (del) {
    event.preventDefault();
    geBtDeleteSel(bp);
  } else if (mod && k === 'd') {
    event.preventDefault();
    geBtDuplicate(bp);
  } else if (event.key === 'Home') {
    event.preventDefault();
    geBtFit();
  } else return false;
  return true;
}

function geBtFit() {
  const el = ge.root.querySelector('.ge-bt');
  const boxes = [...ge.root.querySelectorAll('.ge-bt-nodes .ge-bt-node')].map((n) => geBtBox(n.dataset.bt)).filter(Boolean);
  if (!el || !boxes.length) return;
  const l = Math.min(...boxes.map((b) => b.x)) - 40;
  const t = Math.min(...boxes.map((b) => b.y)) - 70;
  const r = Math.max(...boxes.map((b) => b.x + b.w)) + 40;
  const b = Math.max(...boxes.map((x) => x.y + x.h)) + 40;
  const v = geGraphView();
  v.zoom = Math.min(1.1, Math.max(0.25, Math.min(el.clientWidth / (r - l), el.clientHeight / (b - t))));
  v.x = (el.clientWidth - (r - l) * v.zoom) / 2 - l * v.zoom;
  v.y = -t * v.zoom;
  geBtApplyView();
}

// Ułóż drzewo: rzędy od góry, liście obok siebie, rodzic nad środkiem swoich dzieci.
function geBtLayout(bp) {
  const bt = bp.bt;
  const height = (id) => geBtBox(id)?.h ?? 80;
  const width = (id) => Math.max(200, (geBtBox(id)?.w ?? 200) + 24);
  geChange(() => {
    let cursor = 0;
    const place = (id, y) => {
      const n = geBtNode(bt, id);
      if (!n) return 0;
      const kids = n.children;
      const childY = y + height(id) + 70;
      let cx;
      if (!kids.length) {
        cx = cursor + width(id) / 2;
        cursor += width(id);
      } else {
        const xs = kids.map((c) => place(c, childY));
        cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      }
      n.x = geSnap(cx - (geBtBox(id)?.w ?? 180) / 2, 8);
      n.y = geSnap(y, 8);
      return cx;
    };
    const top = bt.rootY + height('root') + 70;
    if (bt.root) {
      const cx = place(bt.root, top);
      bt.rootX = geSnap(cx - (geBtBox('root')?.w ?? 160) / 2, 8);
    }
    // Węzły bez rodzica — w rzędzie pod drzewem.
    const reach = geBtOrder(bt);
    let ox = 0;
    const maxY = Math.max(top, ...bt.nodes.filter((n) => reach.has(n.id)).map((n) => n.y + height(n.id)));
    bt.nodes.filter((n) => !reach.has(n.id) && !bt.nodes.some((p) => p.children.includes(n.id))).forEach((n) => {
      n.x = ox;
      n.y = geSnap(maxY + 90, 8);
      ox += width(n.id);
    });
  }, { only: ['details'] });
  requestAnimationFrame(() => geBtFit());
}

// ---------- Szczegóły drzewa: ustawienia, węzeł, dekorator, serwis ----------

function geBtPropControl(bp, item, p, attrs) {
  const project = ge.project;
  const bt = bp.bt;
  const v = item.props[p.id];
  const bb = geBtBb(project, bt);
  switch (p.kind) {
    case 'key': {
      const keys = (bb?.bb.keys ?? []).filter((k) => !p.types || p.types.includes(k.type));
      return geSelect('ai-prop', p.id, v ?? '', [['', bb ? '— wybierz klucz —' : '— najpierw Blackboard drzewa —'], ...keys.map((k) => [k.id, `${k.name} (${geBbLabel(k.type)})`])], attrs);
    }
    case 'op': {
      const type = geBtKeyOf(project, bt, item.props.key)?.type;
      return geSelect('ai-prop', p.id, v ?? '', GE_BT_OPS[geBtOpGroup(type)], attrs);
    }
    case 'value': {
      const type = geBtKeyOf(project, bt, item.props.key)?.type;
      if (geBtOpGroup(type) === 'flag') return null;
      return type === 'string' ? geText('ai-prop', p.id, v ?? '', attrs) : geNum('ai-prop', p.id, v ?? 0, type === 'int' ? 'int' : 'float', attrs);
    }
    case 'float': return geNum('ai-prop', p.id, v, 'float', attrs);
    case 'int': return geNum('ai-prop', p.id, v, 'int', attrs);
    case 'bool': return geCheck('ai-prop', p.id, !!v, attrs);
    case 'choice': return geSelect('ai-prop', p.id, v ?? p.def, p.options, attrs);
    case 'sound': return geSelect('ai-prop', p.id, v ?? '', [['', '— bez dźwięku —'], ...geOfKind('sound').map((s) => [s.id, `🔊 ${s.name}`]), ...GE_SOUNDS.map(([k, l]) => [k, `♪ ${l}`])], attrs);
    case 'tree': return geSelect('ai-prop', p.id, v ?? '', [['', '— wybierz —'], ...geOfKind('behavior_tree').filter((b) => b !== bp).map((b) => [b.id, b.name])], attrs);
    case 'class': return geSelect('ai-prop', p.id, v ?? '', [['', '— wybierz —'], ...geOfKind(p.of).map((b) => [b.id, b.name])], attrs)
      + `<button type="button" class="ge-mini" data-ge="ai-new-class" data-of="${p.of}" ${attrs}>＋ Nowa…</button>`;
  }
  return '';
}

// Zmienne Instance Editable klasy zadania / serwisu — wartości dla tego węzła (jak w Szczegółach węzła w UE).
function geBtVarsHtml(item, attrs) {
  const cls = geBp(item.props.cls);
  if (!cls) return '';
  const vars = cls.variables.filter((v) => v.editable);
  const rows = vars.map((v) => {
    const val = item.props.vars?.[v.id] ?? v.value;
    const a = `${attrs} data-var="${v.id}"`;
    const ctl = v.type === 'bool' ? geCheck('ai-var', v.id, !!val, a) : v.type === 'int' || v.type === 'float' ? geNum('ai-var', v.id, val, v.type, a)
      : v.type === 'string' ? geText('ai-var', v.id, val ?? '', a) : '<span class="ge-hint">ten typ ustawisz tylko w klasie</span>';
    return geRow(v.name, ctl, 'Zmienna Instance Editable z klasy — wartość tylko dla tego węzła drzewa.');
  }).join('');
  return geCat(`Zmienne (${cls.name})`, rows || '<p class="ge-hint">Klasa nie ma zmiennych „Instance Editable” (oko 👁 w Mój Blueprint). Takie zmienne ustawisz tutaj osobno dla każdego węzła.</p>')
    + `<div class="ge-det-actions"><button type="button" data-ge="open-bp" data-id="${cls.id}">✎ Otwórz ${geEsc(cls.name)}</button></div>`;
}

function geBtDetailsHtml(bp) {
  const project = ge.project;
  const bt = bp.bt;
  const sel = geBtSel(bp);
  const item = geBtItem(bt, sel);
  const node = sel && sel.kind !== 'root' ? geBtNode(bt, sel.node ?? sel.id) : null;
  if (!item || !node) {
    const bb = geBtBb(project, bt);
    const problems = geBtProblems(project, bp);
    const users = geAllBlueprints(project).filter((b) => (b.graph ? geGraphs(b) : []).some((g) => g.nodes.some((n) => (n.type === 'ai_run_bt' || n.type === 'ai_spawn') && n.props?.tree === bp.id)));
    return `<p class="ge-det-note"><b>Behavior Tree</b> decyduje, co robi AI. Wykonanie idzie od <b>Root</b> w dół i <b>od lewej do prawej</b> (numery w rogach). <b>Selector</b> — pierwsze dziecko, które się uda; <b>Sequence</b> — wszystkie po kolei, dopóki się udają. Niebieskie <b>dekoratory</b> to warunki, zielone <b>serwisy</b> działają w tle.</p>
      ${geCat('Behavior Tree', geRow('Blackboard Asset', geSelect('ai-bt', 'blackboard', bt.blackboard ?? '', [['', '— wybierz —'], ...geOfKind('blackboard').map((b) => [b.id, b.name])]), 'Pamięć AI, z której drzewo czyta klucze.')
        + `<div class="ge-det-actions">${bb ? `<button type="button" data-ge="open-bp" data-id="${bb.id}">✎ Otwórz ${geEsc(bb.name)}</button>` : ''}<button type="button" data-ge="ai-new-bb">＋ Nowy Blackboard</button></div>`)}
      ${geCat(`Problemy (${problems.length})`, problems.length ? `<ul class="ge-bt-problems">${problems.map((p) => `<li class="${p.warn ? 'is-warn' : ''}">${p.warn ? '⚠' : '⛔'} ${geEsc(p.msg)}</li>`).join('')}</ul>` : '<p class="ge-hint">✔ Drzewo jest gotowe do gry.</p>')}
      ${geCat('Uruchamiają go', users.map(geUserRow).join('') || '<p class="ge-hint">Nikt go jeszcze nie uruchamia. W AI Controllerze: Event On Possess → Run Behavior Tree.</p>')}
      ${geCat('Jak używać', `<ol class="ge-steps"><li>Prawy przycisk w pustym miejscu — nowy węzeł. Przeciągnij z <b>dolnego brzegu</b> Root albo Selectora/Sequence do węzła, żeby go podłączyć.</li>
        <li>Prawy przycisk na węźle — <b>dekorator</b> (warunek, np. Blackboard: TargetActor Is Set) albo <b>serwis</b>.</li>
        <li>Dwuklik na zadaniu z Blueprintu otwiera jego klasę.</li></ol><div class="ge-det-actions"><button type="button" data-ge="ai-docs">📖 Poradnik: AI</button></div>`)}`;
  }
  const attrs = `data-node="${node.id}" data-sub="${sel.kind === 'node' ? '' : `${sel.kind}:${item.id}`}"`;
  const defs = sel.kind === 'dec' ? GE_BT_DECORATORS[item.type] : sel.kind === 'svc' ? GE_BT_SERVICES[item.type] : GE_BT_NODES[item.type];
  const rows = (defs.props ?? []).map((p) => {
    const ctl = geBtPropControl(bp, item, p, attrs);
    return ctl == null ? '' : geRow(p.label, ctl, p.hint ?? '');
  }).join('');
  const del = `<div class="ge-det-actions"><button type="button" class="ge-danger" data-ge="ai-bt-del">Usuń</button></div>`;
  if (sel.kind === 'node') {
    return `<p class="ge-det-note"><b>${geEsc(geBtNodeTitle(node))}</b> — ${geEsc(defs.desc)}</p>
      ${geCat('Węzeł', geRow('Node Name', geText('ai-name', 'name', node.name, `${attrs} placeholder="${geEsc(geBtNodeTitle(node))}"`), 'Własna nazwa widoczna w drzewie (np. „Goń gracza”).') + rows)}
      ${node.type === 'bp_task' ? geBtVarsHtml(item, attrs) : ''}
      ${geCat('Dekoratory i serwisy', `<p class="ge-hint">${node.decorators.length} dekoratorów, ${node.services.length} serwisów. Kliknij jeden w drzewie, żeby go ustawić.</p>
        <div class="ge-det-actions"><button type="button" data-ge="ai-add-dec">◆ Dodaj dekorator</button><button type="button" data-ge="ai-add-svc">⟳ Dodaj serwis</button></div>`)}
      ${del}`;
  }
  if (sel.kind === 'dec') {
    const flow = defs.cond ? geCat('Flow Control', geRow('Observer aborts', geSelect('ai-prop', 'abort', item.props.abort ?? 'none', GE_BT_ABORTS, attrs),
      'None — sprawdza warunek tylko przy wejściu. Self — przerywa ten węzeł, gdy warunek przestanie być spełniony. Lower Priority — przerywa węzły na prawo, gdy warunek zacznie być spełniony. Both — jedno i drugie.')
      + geRow('Inverse Condition', geCheck('ai-prop', 'inverse', !!item.props.inverse, attrs), 'Odwraca warunek (NOT).')) : '';
    return `<p class="ge-det-note"><b>${geEsc(defs.full ?? defs.label)}</b> (dekorator na <i>${geEsc(node.name || geBtNodeTitle(node))}</i>) — ${geEsc(defs.desc)}</p>
      ${rows ? geCat('Ustawienia', rows) : ''}${flow}${del}`;
  }
  return `<p class="ge-det-note"><b>${geEsc(item.type === 'bp_service' ? geAiClassName(item.props.cls) ?? defs.label : defs.label)}</b> (serwis na <i>${geEsc(node.name || geBtNodeTitle(node))}</i>) — ${geEsc(defs.desc)}</p>
    ${geCat('Ustawienia', rows + geRow('Interval (s)', geNum('ai-prop', 'interval', item.props.interval, 'float', attrs), 'Co ile sekund serwis działa.')
      + geRow('Random Deviation (s)', geNum('ai-prop', 'deviation', item.props.deviation, 'float', attrs), 'Losowe odchylenie odstępu — kilku przeciwników nie myśli w tej samej klatce.'))}
    ${item.type === 'bp_service' ? geBtVarsHtml(item, attrs) : ''}${del}`;
}

// ---------- Szczegóły klas AI i Ustawienia klasy aktora ----------

function geAiBpDefaultsHtml(bp) {
  const kind = geKind(bp);
  if (!GE_AI_BP_KINDS.includes(kind)) return null;
  if (kind === 'ai_controller') {
    const pawns = geOfKind('actor').filter((b) => b.defaults?.aiController === bp.id);
    return `<p class="ge-det-note"><b>AI Controller</b> steruje postacią (pionkiem) zamiast gracza. Gdy zaczyna nią sterować, uruchamia się <b>Event On Possess</b> — tam zwykle jest <b>Run Behavior Tree</b>. Pionka dostaje z Ustawień jego klasy (AI Controller Class).</p>
      ${geCat('Steruje klasami', pawns.map(geUserRow).join('') || '<p class="ge-hint">Żadna klasa go jeszcze nie używa. W klasie postaci: Ustawienia klasy › AI › AI Controller Class.</p>')}
      ${geCat('Węzły', '<p class="ge-hint"><b>Run Behavior Tree</b>, <b>Get Controlled Pawn</b>, <b>Move To Actor / Location</b>, <b>Set Focus</b>, <b>Stop Logic</b>, <b>Get/Set Blackboard Value</b> — wszystkie w kategorii <b>AI</b> menu prawego przycisku.</p><div class="ge-det-actions"><button type="button" data-ge="ai-new-bt">🌳 Nowy Behavior Tree</button><button type="button" data-ge="ai-docs">📖 Poradnik: AI</button></div>')}`;
  }
  const users = geOfKind('behavior_tree').filter((b) => b.bt.nodes.some((n) => n.props?.cls === bp.id || n.services.some((s) => s.props?.cls === bp.id)));
  const task = kind === 'bt_task';
  return `<p class="ge-det-note">${task
    ? '<b>Zadanie Behavior Tree</b>: <b>Event Receive Execute AI</b> uruchamia się, gdy drzewo do niego dojdzie. Zrób swoje i wywołaj <b>Finish Execute</b> (Success — udało się). Do tego czasu zadanie trwa i co klatkę dostaje <b>Receive Tick AI</b>.'
    : '<b>Serwis Behavior Tree</b>: dopóki działa gałąź, do której go przypięto, co <b>Interval</b> sekund uruchamia się <b>Event Receive Tick AI</b>. Najczęściej sprawdza świat i zapisuje wynik w Blackboardzie (Set Blackboard Value).'}</p>
    <p class="ge-hint">Zmienne z okiem 👁 (Instance Editable) ustawisz osobno w każdym węźle drzewa. Owner Controller — AI Controller, Controlled Pawn — jego postać.</p>
    ${geCat('Używany w drzewach', users.map(geUserRow).join('') || '<p class="ge-hint">Żaden Behavior Tree go jeszcze nie używa.</p>')}
    <div class="ge-det-actions"><button type="button" data-ge="ai-docs">📖 Poradnik: AI</button></div>`;
}

// Kategoria „AI” w Ustawieniach klasy aktora (jak Pawn › AI Controller Class i Auto Possess AI w Unreal Engine).
function geAiActorCat(bp) {
  const d = bp.defaults;
  const aic = geAsset(ge.project, d.aiController, 'ai_controller');
  return geCat('AI (Pawn)', geRow('AI Controller Class', geSelect('ai-actor', 'aiController', d.aiController ?? '', [['', '— brak (None) —'], ...geOfKind('ai_controller').map((b) => [b.id, b.name])]), 'AI Controller, który dostaje każdy aktor tej klasy i steruje nim (Behavior Tree).')
    + geRow('Auto Possess AI', geSelect('ai-actor', 'autoPossessAI', d.autoPossessAI ?? 'both', GE_AUTO_POSSESS), 'Kiedy aktor dostaje AI Controller: postawiony na poziomie (Placed in World), stworzony w grze (Spawned) albo zawsze. Postać gracza (Default Pawn) zostaje sterowana przez gracza.')
    + `<div class="ge-det-actions">${aic ? `<button type="button" data-ge="open-bp" data-id="${aic.id}">✎ Otwórz ${geEsc(aic.name)}</button>` : '<button type="button" data-ge="ai-new-aic">＋ Nowy AI Controller</button>'}
      <button type="button" data-ge="ai-template" title="Tworzy Blackboard, Behavior Tree, AI Controller, serwis i zadanie: patrol wokół domu i podążanie za graczem, gdy jest blisko">🧠 Szablon: Strażnik (patrol + pościg)</button></div>`);
}

// ---------- Kliknięcia i zmiany pól ----------

// Nowy zasób rodzaju kind (dialog z nazwą); po utworzeniu done(bp) — np. podpięcie do węzła drzewa.
async function geAiNewClassFor(bp, kind, done) {
  const info = GE_NEW_ASSET[kind];
  const name = await geDialog({ title: info.title, text: info.text, input: info.name, buttons: [{ label: 'Utwórz', value: true, primary: true }, { label: 'Anuluj', value: null }] });
  if (!name?.trim()) return null;
  let made = null;
  geChange(() => {
    made = geAddBlueprint(ge.project, geUniqueName(name.trim(), ge.project.blueprints.map((b) => b.name)), {}, kind);
    made.folder = bp?.folder ?? ge.cbFolder;
    geAiCreated(made);
    ge.dirty.add(made.id);
    geLog(`Utworzono ${made.name} (${GE_KINDS[kind].label}). ${info.done}`);
  }, { only: ['drawer', 'tabs', 'details'] });
  if (made && done) done(made);
  return made;
}

function geAiClick(action, id, bp, btn) {
  const bt = bp?.bt;
  const sel = bp && geBtSel(bp);
  const target = () => {
    const n = bt && geBtNode(bt, btn.dataset.node);
    const [kind, sid] = String(btn.dataset.sub ?? '').split(':');
    return !n ? null : kind === 'dec' ? n.decorators.find((d) => d.id === sid) : kind === 'svc' ? n.services.find((s) => s.id === sid) : n;
  };
  switch (action) {
    case 'ai-docs': geShowDocs('ai'); break;
    case 'ai-bb-add': geAiBbAddKey(bp, btn); break;
    case 'ai-bb-del': geChange(() => { bp.bb.keys = bp.bb.keys.filter((k) => k.id !== id); }, { only: ['details', 'drawer'] }); break;
    case 'ai-bt-fit': geBtFit(); break;
    case 'ai-bt-layout': geBtLayout(bp); break;
    case 'ai-bt-del': geBtDeleteSel(bp); break;
    case 'ai-add-dec':
    case 'ai-add-svc': {
      const n = sel && geBtNode(bt, sel.node ?? sel.id);
      if (n) geMenu(btn, geBtSubItems(bp, n, action === 'ai-add-dec' ? 'dec' : 'svc'));
      break;
    }
    case 'ai-new-class': {
      const item = target();
      if (item) geAiNewClassFor(bp, btn.dataset.of, (cls) => geChange(() => { item.props.cls = cls.id; }, { only: ['details'] }));
      break;
    }
    case 'ai-new-bb': geAiNewClassFor(bp, 'blackboard', (b) => geChange(() => { bt.blackboard = b.id; }, { only: ['details'] })); break;
    case 'ai-new-bt': geAiNewClassFor(bp, 'behavior_tree'); break;
    case 'ai-new-aic': geAiNewClassFor(bp, 'ai_controller', (c) => geChange(() => { bp.defaults.aiController = c.id; }, { only: ['details'] })); break;
    case 'ai-template': geAiGuardTemplate(bp); break;
  }
}

function geAiChange(scope, key, value, el, bp) {
  const bt = bp?.bt;
  const item = () => {
    const n = bt && geBtNode(bt, el.dataset.node);
    const [kind, sid] = String(el.dataset.sub ?? '').split(':');
    return !n ? null : kind === 'dec' ? n.decorators.find((d) => d.id === sid) : kind === 'svc' ? n.services.find((s) => s.id === sid) : n;
  };
  switch (scope) {
    case 'ai-bbkey': {
      const k = bp.bb.keys.find((x) => x.id === el.dataset.id);
      if (!k) return true;
      geChange(() => {
        if (key === 'name') geAiRenameKey(bp, k, value);
        else k[key] = value;
      }, { only: ['details', 'drawer'] });
      return true;
    }
    case 'ai-bt':
      geChange(() => { bt[key] = value || null; }, { only: ['details'] });
      return true;
    case 'ai-name': {
      const n = geBtNode(bt, el.dataset.node);
      if (n) geChange(() => { n.name = String(value).trim(); }, { only: ['details'] });
      return true;
    }
    case 'ai-prop': {
      const it = item();
      if (!it) return true;
      geChange(() => {
        it.props[key] = key === 'cls' || key === 'tree' ? value || null : value;
        // Inny typ klucza — inne porównania (Is Set dla bool / Object, Is Equal To dla liczb).
        if (key === 'key' && GE_BT_OPS && it.props.op !== undefined) {
          const ops = GE_BT_OPS[geBtOpGroup(geBtKeyOf(ge.project, bt, value)?.type)];
          if (!ops.some(([o]) => o === it.props.op) && (it.type === 'blackboard' || it.type === 'conditional_loop')) it.props.op = ops[0][0];
        }
      }, { only: ['details'] });
      return true;
    }
    case 'ai-var': {
      const it = item();
      if (!it) return true;
      geChange(() => {
        it.props.vars = { ...(it.props.vars ?? {}), [el.dataset.var]: value };
      }, { only: ['details'] });
      return true;
    }
    case 'ai-actor':
      geChange(() => { bp.defaults[key] = value || (key === 'autoPossessAI' ? 'both' : null); }, { only: ['details'] });
      return true;
  }
  return false;
}

// ---------- Szablon: Strażnik (patrol wokół domu i podążanie za graczem) ----------

// Tworzy BB_, BTS_, BTT_, BT_ i AIC_ z gotową logiką, a klasa bp dostaje AI Controller.
function geAiGuardTemplate(bp) {
  const base = bp.name.replace(/^BP_/, '') || 'Straznik';
  const taken = () => ge.project.blueprints.map((b) => b.name);
  let made = [];
  geChange(() => {
    const p = ge.project;
    const folder = bp.folder ?? ge.cbFolder;
    const mk = (name, kind) => {
      const b = geAddBlueprint(p, geUniqueName(name, taken()), {}, kind);
      b.folder = folder;
      made.push(b);
      ge.dirty.add(b.id);
      return b;
    };
    // Blackboard: kogo goni, gdzie mieszka, dokąd patroluje.
    const bb = mk('BB_' + base, 'blackboard');
    const key = (name, type) => {
      const k = { id: 'k' + bb.bb.nextId++, name, type, desc: '' };
      bb.bb.keys.push(k);
      return k;
    };
    const kTarget = key('TargetActor', 'object');
    kTarget.desc = 'Gracz, gdy jest blisko (ustawia serwis).';
    const kHome = key('HomeLocation', 'vector');
    kHome.desc = 'Miejsce startu (ustawia AI Controller w On Possess).';
    const kPatrol = key('PatrolLocation', 'vector');
    kPatrol.desc = 'Losowy punkt patrolu (ustawia zadanie).';

    // Serwis: gracz bliżej niż Zasieg → TargetActor = gracz, w przeciwnym razie — wyczyść.
    const svc = mk('BTS_WidziGracza', 'bt_service');
    {
      const g = geGraph(svc);
      const range = g.variable('Zasieg', 'float', 300, true);
      const tick = g.add('ev_bt_tick', 32, 64);
      const player = g.add('get_pawn', 32, 300);
      const dist = g.add('distance', 300, 260);
      const get = g.add('var_get', 300, 380, { var: range });
      const le = g.add('le', 560, 300);
      const branch = g.add('branch', 560, 64);
      const set = g.add('bb_set_object', 840, 20, { key: 'TargetActor' });
      const clear = g.add('bb_clear', 840, 200, { key: 'TargetActor' });
      g.link(tick, 'then', branch);
      g.link(tick, 'pawn', dist, 'target');
      g.link(player, 'out', dist, 'other');
      g.link(dist, 'out', le, 'a');
      g.link(get, 'out', le, 'b');
      g.link(le, 'out', branch, 'cond');
      g.link(branch, 'true', set);
      g.link(player, 'out', set, 'value');
      g.link(branch, 'false', clear);
    }
    // Zadanie: PatrolLocation = HomeLocation + losowy wektor (Promien), potem Finish Execute.
    const task = mk('BTT_LosowyPunkt', 'bt_task');
    {
      const g = geGraph(task);
      const ev = g.add('ev_bt_execute', 32, 64);
      const home = g.add('bb_get_vector', 32, 300, { key: 'HomeLocation' });
      const rx = g.add('rand_float', 260, 300, {}, { min: -200, max: 200 });
      const ry = g.add('rand_float', 260, 420, {}, { min: -200, max: 200 });
      const mv = g.add('make_vec', 500, 340);
      const sum = g.add('vec_add', 700, 300);
      const set = g.add('bb_set_vector', 420, 40, { key: 'PatrolLocation' });
      const fin = g.add('bt_finish', 900, 40);
      g.link(ev, 'then', set);
      g.link(rx, 'out', mv, 'x');
      g.link(ry, 'out', mv, 'y');
      g.link(home, 'out', sum, 'a');
      g.link(mv, 'out', sum, 'b');
      g.link(sum, 'out', set, 'value');
      g.link(set, 'then', fin);
    }
    // Behavior Tree: Selector [serwis] → (Goń: TargetActor Is Set, aborts Both → Move To) | (Patrol: punkt → Move To → Wait).
    const tree = mk('BT_' + base, 'behavior_tree');
    {
      const t = tree.bt;
      t.blackboard = bb.id;
      const node = (type, x, y, name = '', props = {}) => {
        const n = { id: 'n' + t.nextId++, type, x, y, name, props: geAiPropsDefaults(GE_BT_NODES[type].props, props), decorators: [], services: [], children: [] };
        t.nodes.push(n);
        return n;
      };
      t.rootX = 300;
      t.rootY = 0;
      const sel = node('selector', 290, 130, 'Strażnik');
      sel.services.push({ id: 's' + t.nextId++, type: 'bp_service', props: { cls: svc.id, interval: 0.25, deviation: 0.05 } });
      const chase = node('sequence', 40, 320, 'Podąża za graczem');
      chase.decorators.push({ id: 'd' + t.nextId++, type: 'blackboard', props: { key: kTarget.id, op: 'set', value: 0, abort: 'both', inverse: false } });
      const go = node('move_to', 40, 520, '', { key: kTarget.id, radius: 8 });
      const patrol = node('sequence', 520, 320, 'Patroluje');
      const pick = node('bp_task', 300, 520, '', { cls: task.id });
      const walk = node('move_to', 520, 520, '', { key: kPatrol.id, radius: 8 });
      const rest = node('wait', 740, 520, '', { time: 1.5, deviation: 0.5 });
      t.root = sel.id;
      sel.children = [chase.id, patrol.id];
      chase.children = [go.id];
      patrol.children = [pick.id, walk.id, rest.id];
    }
    // AI Controller: On Possess → zapamiętaj dom → Run Behavior Tree.
    const aic = mk('AIC_' + base, 'ai_controller');
    {
      const g = geGraph(aic);
      const ev = g.add('ev_ai_possess', 32, 64);
      const use = g.add('ai_use_bb', 340, 64, { bb: bb.id });
      const loc = g.add('get_location', 340, 260);
      const home = g.add('bb_set_vector', 640, 64, { key: 'HomeLocation' });
      const run = g.add('ai_run_bt', 960, 64, { tree: tree.id });
      g.link(ev, 'then', use);
      g.link(use, 'then', home);
      g.link(ev, 'pawn', loc, 'target');
      g.link(loc, 'out', home, 'value');
      g.link(home, 'then', run);
    }
    bp.defaults.aiController = aic.id;
    bp.defaults.autoPossessAI = 'both';
    if (!(Number(bp.defaults.moveSpeed) > 0)) bp.defaults.moveSpeed = 160;
  }, { only: ['details', 'drawer', 'tabs'] });
  geLog(`🧠 Strażnik gotowy: ${made.map((b) => b.name).join(', ')}. ${bp.name} patroluje wokół miejsca startu, a gdy gracz podejdzie bliżej niż 300 px — idzie za nim. Zasięg zmienisz w ${made.find((b) => geKind(b) === 'bt_service')?.name} (zmienna Zasieg).`);
}

// ---------- Dokumentacja (Pomoc › Dokumentacja › karta „AI”) ----------

const GE_DOC_AI = [
  { cat: 'Wstęp', html: `<h4>AI — postacie, które myślą same (jak w Unreal Engine)</h4>
    <p>Przeciwnik, strażnik albo zwierzątko w grze powinno <b>samo</b> decydować, co robić: chodzić po okolicy, podejść do gracza, uciec, odpocząć. W Unreal Engine robi się to trzema klockami — i tak samo tutaj.</p>
    <div class="ge-doc-flow">
      <div><b>📋 Blackboard</b><span>pamięć: kogo widzę, dokąd idę</span></div><i>→</i>
      <div><b>🌳 Behavior Tree</b><span>drzewo decyzji: co robić i kiedy</span></div><i>→</i>
      <div><b>🧠 AI Controller</b><span>„mózg”, który uruchamia drzewo</span></div><i>→</i>
      <div><b>📘 Postać (Pawn)</b><span>Ustawienia klasy › AI</span></div>
    </div>
    <h4>Najkrótsza droga (2 minuty)</h4>
    <ol class="ge-steps">
      <li>Otwórz klasę postaci (np. BP_Strażnik), kliknij <b>⚙ Ustawienia klasy</b>.</li>
      <li>W kategorii <b>AI (Pawn)</b> kliknij <b>🧠 Szablon: Strażnik</b>. Powstaną BB_, BT_, AIC_, serwis BTS_WidziGracza i zadanie BTT_LosowyPunkt.</li>
      <li>Postaw postać na poziomie, ustaw graczowi Default Pawn i zagraj ▶. Strażnik krąży wokół miejsca startu, a gdy podejdziesz — idzie za tobą.</li>
    </ol>
    <p class="ge-doc-tip">💡 Ruch AI to zwykłe <b>Add Movement Input</b> — prędkość bierze się z <b>Prędkości ruchu</b> w Ustawieniach klasy postaci, a Animation Blueprint (Paper ZD) widzi tę prędkość jak przy graczu.</p>` },
  { cat: '1. Blackboard', html: `<h4>Blackboard — pamięć AI</h4>
    <p>Blackboard to lista <b>kluczy</b> z nazwą i typem. AI Controller, zadania i serwisy <b>zapisują</b> w nich to, co wiedzą, a Behavior Tree je <b>czyta</b>.</p>
    <table class="ge-doc-table"><tr><th>Klucz</th><th>Typ</th><th>Po co</th></tr>
      <tr><td>TargetActor</td><td>Object</td><td>kogo gonię / za kim idę</td></tr>
      <tr><td>HomeLocation</td><td>Vector</td><td>gdzie jest mój dom</td></tr>
      <tr><td>CzyZmeczony</td><td>Bool</td><td>czy muszę odpocząć</td></tr></table>
    <p>W Blueprincie: <b>Set Blackboard Value as …</b> zapisuje, <b>Get Blackboard Value as …</b> odczytuje, <b>Clear Blackboard Value</b> czyści. Target to AI Controller, jego pionek albo (w zadaniu i serwisie) nic — wtedy chodzi o drzewo, które to zadanie wykonuje.</p>` },
  { cat: '2. Behavior Tree', html: `<h4>Behavior Tree — drzewo decyzji</h4>
    <p>Wykonanie zaczyna się w <b>Root</b> i idzie w dół, <b>od lewej do prawej</b> (numery w rogach węzłów). Kolejność dzieci wynika z ich położenia — przesuń węzeł w lewo, a wykona się wcześniej.</p>
    <ul class="ge-doc-list">
      <li><b>Selector (?)</b> — próbuje dzieci po kolei, aż któreś się <b>uda</b>. Na lewo najważniejsze zachowanie, na prawo — domyślne.</li>
      <li><b>Sequence (→)</b> — wykonuje dzieci po kolei, dopóki się <b>udają</b>. Np. wybierz punkt → idź → poczekaj.</li>
      <li><b>Simple Parallel (⇉)</b> — zadanie główne i w tle druga gałąź naraz.</li>
      <li><b>Zadania</b> (fioletowe): Move To, Wait, Rotate to face BB entry, Play Sound, Run Behavior Tree i twoje <b>BTT_</b>.</li>
    </ul>
    <p>Drzewo, które dojdzie do końca, zaczyna od nowa — AI myśli cały czas.</p>` },
  { cat: '3. Dekoratory i Observer Aborts', html: `<h4>Dekoratory — warunki</h4>
    <p>Niebieski pasek nad węzłem. <b>Blackboard</b> sprawdza klucz (np. <i>TargetActor Is Set</i>) — gdy warunek nie jest spełniony, węzeł się nie wykona i Selector idzie dalej. Inne: <b>Cooldown</b> (nie częściej niż co X s), <b>Loop</b>, <b>Time Limit</b>, <b>Is At Location</b>, <b>Force Success</b>, <b>Conditional Loop</b>, <b>Compare BBEntries</b>.</p>
    <h4>Observer Aborts — AI zmienia zdanie</h4>
    <table class="ge-doc-table"><tr><th>Ustawienie</th><th>Co robi</th></tr>
      <tr><td>None</td><td>warunek sprawdzany tylko przy wejściu</td></tr>
      <tr><td>Self</td><td>warunek przestał być spełniony → przerwij ten węzeł (gracz uciekł — przestań go gonić)</td></tr>
      <tr><td>Lower Priority</td><td>warunek zaczął być spełniony → przerwij to, co na prawo (patrol), i wejdź tutaj</td></tr>
      <tr><td>Both</td><td>jedno i drugie — najczęstszy wybór przy „gonię / patroluję”</td></tr></table>` },
  { cat: '4. Serwisy i własne zadania', html: `<h4>Serwis (BTS_) — oczy i uszy AI</h4>
    <p>Zielony pasek pod węzłem. Dopóki działa ta gałąź, co <b>Interval</b> sekund uruchamia się <b>Event Receive Tick AI</b>. Typowy serwis sprawdza, czy gracz jest blisko (Get Player Pawn + Get Distance To), i zapisuje wynik w Blackboardzie.</p>
    <h4>Zadanie (BTT_) — własna akcja</h4>
    <p><b>Event Receive Execute AI</b> uruchamia się, gdy drzewo do niego dojdzie. Na końcu zawsze wywołaj <b>Finish Execute</b> — z zaznaczonym Success, gdy się udało. Zadanie może trwać dłużej (Delay, Receive Tick AI) — kończy je dopiero Finish Execute.</p>
    <p class="ge-doc-tip">💡 Zmienne z okiem 👁 (Instance Editable) w BTT_ / BTS_ ustawisz osobno w Szczegółach każdego węzła drzewa — jedno zadanie „Czekaj na sygnał” może mieć różne czasy w różnych miejscach.</p>` },
  { cat: '5. AI Controller i ruch', html: `<h4>AI Controller</h4>
    <p>Klasa postaci wskazuje go w <b>Ustawieniach klasy › AI (Pawn) › AI Controller Class</b>. <b>Auto Possess AI</b> mówi kiedy: postawiony na poziomie, stworzony w grze (Spawn Actor) albo zawsze. W <b>Event On Possess</b> wywołaj <b>Run Behavior Tree</b>.</p>
    <h4>Ruch</h4>
    <ul class="ge-doc-list">
      <li><b>Move To</b> (w drzewie) i <b>AI MoveTo</b> (w Blueprincie, z pinami On Success / On Fail) — omijają ściany (ścieżka A* po kratkach wielkości połowy postaci).</li>
      <li>Postać z <b>grawitacją</b> (platformówka) idzie w poziomie i podskakuje, gdy coś ją zatrzyma.</li>
      <li>Brak postępu przez 3 sekundy — ruch się nie udał (Move To kończy się porażką).</li>
      <li><b>Set Focus</b> / serwis <b>Set default focus</b> obracają postać przodem do celu.</li>
    </ul>
    <p class="ge-doc-tip">💡 Breakpoint (F9) w Blueprincie AI pokazuje aktywne węzły drzewa i wszystkie klucze Blackboardu.</p>` }
];

function geDocAiEntries() {
  return GE_DOC_AI.map((sec) => ({ cat: sec.cat, search: (sec.cat + ' ' + sec.html.replace(/<[^>]+>/g, ' ')).toLowerCase(), html: `<section class="ge-doc-sec ge-doc-zd">${sec.html}</section>` }));
}
