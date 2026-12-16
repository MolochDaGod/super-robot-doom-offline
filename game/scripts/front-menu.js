import {checkpointVoyage} from "./lib/voyage-route.js";
import { tuned } from "./lib/custom-bonus.js";
import {turnStand,launchCard,faceLaunch,low} from "./lib/turns.js";
import { deckPanel, flatDeck } from "./lib/command-deck.js";
import { cycleGlyphs } from "./lib/pad-glyphs.js";
import { arenaOpen, GATE } from "./lib/arena-gate.js";
import { mercRows, nextMerc, slotsOf, MERC_BUY } from "./lib/merc.js";
import { animate } from "builtin/tween";
import UI_THEME from "./lib/data/ui-theme.yml"; const UI_SOUND = UI_THEME.sound; // cockpit-glass menu sounds (creator 2026-11-30)
// The front of the game: PRESS START over a slow flight across the battlefield, the main menu (Story / Arena),
// the arena desk (an office under the plain, the camera looking down at the desk), then the hangar's mech select.
// Pad: d-pad or stick moves, A confirms, B / select goes back. Keys: W/S, space or click. state.screen: "title" | "menu" | "desk" | null.
import FRONT from "./lib/data/front.yml";
import TUT from "./lib/data/tutorial.yml"; // basic training pages (creator 2026-11-24)
import AR from "./lib/data/arcade.yml";
import FRAMES from "./lib/data/frames.yml";
import { decodeSave, PICK_KEYS } from "./lib/runcode.js";
const NGD = () => (AR.difficulty ?? []).filter((x) => !x.hidden); // the NEW GAME+ window's difficulties
const defaultDifficulty = s => (s.arcFriend?1:0) + (s.ngCode && !s.storyNG ? 1 : 0) + mercRows(s).length + 1 + Math.max(0, NGD().findIndex(d => d.id === (s.arcDiff ?? "normal")));
const SUN_IDX = () => (AR.route ?? []).reduce((n, P) => n + (P.stages?.length ?? 0), 0); // the first leg past the Earth ending: the Sun (matches arcade-sim MAIN_END + 1) // story passwords (creator 2026-11-27) // the arena menu's environments (creator 2026-11-23)
import { raycast } from "builtin/physics";
import { galleryItems, ZOOMS, PILOTS, pilotOf } from "./lib/gallery.js";
import { CLIPS as MCLIPS } from "./mech-anim.js";
// Story is the paid mode; builders testing in the build room play it free (creator 2026-12-10: "give another pilot a free copy of story mode here, to help test it")
function storyOwned(ctx, s) {
  if (s.pilotGift || s.purchases?.["story-mode"] || s.storyFoundersPass === true) return true;
  if (ctx.world?.mode !== "dev") return false;
  const pilot = ctx.place.players.find(p => p.id === ctx.self.id);
  // Chris wants to exercise the standard checkout instead of the build-room shortcut.
  return !!pilot?.isEditor && pilot.userId !== "pa_32d1d672e3d28807c5ccbab6486a09f1";
}
let manualItems = () => [], manP = null, freeDossiers=null; const manLoad = () => (manP ??= import("./lib/manual.js").then((m) => { manualItems = m.manualItems; freeDossiers=m.releaseManual; }).catch(() => { manP = null; })); // the field manual (creator 2026-11-26); its pages arrive after the pilot stands (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB)
const O = FRONT.office;
const ARC_MODES = AR.command?.modes ?? [{ id: "action", label: "ACTION" }, { id: "command", label: "COMMAND" }]; // the Arcade mode screen (creator 2026-11-26)

// Once per existing save, before this version can accept a password, even through Arcade.
// A pilot's old progress is a game entitlement, not a new purchase or a receipt.
function welcomeStoryPilot(s) {
  if (s.storyFoundersPass != null) return;
  const progress = s.storySave?.story || s.storySave?.flags?.voy || s.arcSave?.story || s.clears?.story > 0 ||
    s.storySlots?.some(slot => !!slot?.code) || (s.storyLv && Object.values(s.storyLv).some(n => n > 0));
  s.storyFoundersPass = !!progress && !s.purchases?.["story-mode"];
  if (s.storyFoundersPass) s.storyGate = null;
}
export function onInput(ctx, input) {
  const s = ctx.self.state, ss = ctx.self.session;
  welcomeStoryPilot(s);
  if (s.askQuit) { // LEAVE THE RUN? YES / NO (creator 2026-12-09): every way to the title from mid-run asks first, NO lit
    const P = input.pressed ?? {}, A = input.axes ?? {}, q = s.askQuit; if (ctx.now() - (q.at ?? 0) < 250) return; // the press that opened it is not its answer
    const e = Math.abs(A.moveX ?? 0) > 0.5 || Math.abs(A.moveZ ?? 0) > 0.5; if (e && !ss.aqEdge) s.askQuit = { ...q, sel: q.sel ? 0 : 1 }; ss.aqEdge = e;
    if (P.w1 || P.w2 || P.w3 || P.w4) s.askQuit = { ...q, sel: q.sel ? 0 : 1 };
    const ad = input.actionData?.pauseGo; if (P.pauseGo && ad?.q === undefined) return;
    const pick = P.pauseGo ? ad.q : (P.jump || P.fire) ? s.askQuit.sel : (P.special || P.title || P.menu) ? 0 : null;
    if (pick == null) return;
    s.askQuit = null; ss.goAt = ctx.now();
    if (pick) { if (s.menu) { s.menu = false; ctx.place.timeScale = 1; } s.frame = null; s.arenaPlan = null; s.arcadePlan = false; s.hangarFrom = null; s.screen = "title"; s.frontSel = 0; s.menuFrom = Math.round(ctx.now()); }
    return;
  }
  { const P = input.pressed ?? {}; if (P.w1 || P.w2 || P.w3 || P.w4) ctx.emit("uiEvent", { name: "padNav", payload: { dx: P.w2 ? 1 : P.w4 ? -1 : 0, dy: P.w3 ? 1 : P.w1 ? -1 : 0 } }, { audience: { player: ctx.self.id } }); } // the d-pad's step, handed to the page's menu grid (creator 2026-12-07)
  if (input.pressed.title && input.actionData?.title?.roll) { const R = input.actionData.title.roll, D = (AR.arena?.rolls ?? []).find((x) => x.key === R.k), st = String(R.st ?? ""); // the arena's per-stage dials (creator 2026-12-09)
    if (D && (AR.arena?.stages ?? []).some((x) => x.id === st)) { const all = { ...(s.arenaRolls ?? {}) }, row = { ...(all[st] ?? {}) };
      if (R.reset) delete row[D.key]; else { const cur = typeof row[D.key] === "number" ? row[D.key] : (D.def ?? D.min), v = Math.round(Math.min(D.max, Math.max(D.min, cur + Math.sign(Number(R.d) || 0) * D.step)) * 1000) / 1000; row[D.key] = v; }
      all[st] = row; s.arenaRolls = all; } return; }
  if (input.pressed.title && input.actionData?.title?.todo) { const me = ctx.place.players.find((p) => p.id === ctx.self.id); if (me?.userId === "pa_c0caa92c04284472be8336c618351212") s.todoOpen = !s.todoOpen; return; } // the creator's TO-DO list (creator 2026-11-27)
  if (input.pressed.title && input.actionData?.title?.todoDoc) { const me = ctx.place.players.find((p) => p.id === ctx.self.id); const path = String(input.actionData.title.todoDoc); if (me?.userId === "pa_c0caa92c04284472be8336c618351212" && /^todo\/[a-z0-9-]+\.md$/.test(path)) { if (s.todoDoc?.path === path) s.todoDoc = null; else { const text = ctx.files.read(path); s.todoDoc = text ? { path, text: text.slice(0, 6000) } : { path, text: "# not found\n" + path }; } } return; } // a to-do item's own page beside the list (creator 2026-12-08)
  if (input.pressed.title && input.actionData?.title?.sfxTry) { const me = ctx.place.players.find((p) => p.id === ctx.self.id); const c = String(input.actionData.title.sfxTry); if (me && /^cdn\/moodboard-[a-z-]+\/sfx-[a-z0-9-]+\.mp3$/.test(c)) ctx.emit("playSound", { clip: c, position: me.feetPosition, volume: 0.9 }, { audience: { player: me.id } }); return; } // the creator's radio-sound audition (creator 2026-11-29)
  if (input.pressed.title && input.actionData?.title?.mirror) { const me = ctx.place.players.find((p) => p.id === ctx.self.id); // the creator's warp to the mirror hall and back (creator 2026-12-03)
    if (me?.userId === "pa_c0caa92c04284472be8336c618351212" && ctx.world.mode === "dev") { if (ctx.self.place === "mirror") ctx.cross(ctx.self, s.mirrorFrom && s.mirrorFrom !== "mirror" ? s.mirrorFrom : "main"); else { s.mirrorFrom = ctx.self.place; ctx.cross(ctx.self, "mirror"); } } return; }
  if (input.pressed.title && input.actionData?.title?.sfxFold) { const me = ctx.place.players.find((p) => p.id === ctx.self.id); if (me?.userId === "pa_c0caa92c04284472be8336c618351212") s.sfxOpen = !s.sfxOpen; return; } // the creator's folding radio-sound row (creator 2026-11-29)
  if (input.pressed.title && input.actionData?.title?.keepDo) { const me = ctx.place.players.find((p) => p.id === ctx.self.id); if (me?.userId === "pa_c0caa92c04284472be8336c618351212") { s.keepDo = !s.keepDo; s.keepDoN = 0; } return; } // the creator's DO toggle (creator 2026-11-27)
  { const hd = input.pressed.title ? input.actionData?.title : null; if (hd?.hg && s.storyTrain) { hgSysPick(ctx, s, hd); return; } } // the hangar's TITLE / PASSWORD / SAVE GAME (creator 2026-12-09)
  { const tr = input.pressed.title ? input.actionData?.title?.train : null; if (tr && s.storyTrain) { trainPick(ctx, s, tr); return; } } // story mode training stop (creator 2026-11-27)
  if (s.irlIntro && (input.pressed.descend || input.pressed.jump || input.pressed.prevWeapon || input.actionData?.title?.irl)) { s.irlIntro = false; tick(ctx); return; } // the track's briefing: X / A / space / OK puts it away (creator 2026-11-21)
  if (input.pressed.title && input.actionData?.title?.go === "manual" && s.screen !== "manual") { s.manFrom = s.screen ?? null; s.manClosedAt = 0; s.screen = "manual"; s.manSel = s.manSel ?? 0; s.manPage = 0; s.menuFrom = ctx.now(); tick(ctx); return; } // the field manual opens from anywhere: the menu, the end of the run (creator 2026-11-26)
  const padBack = input.pressed.special && !s.sheet && !s.frame; // B on the pad = Backspace (creator 2026-11-19)
  if (!s.screen && ctx.now() - (s.manClosedAt ?? -1e9) > 800 && ((input.pressed.title && (input.actionData?.title?.go === "quit" || ((s.menu || !s.frame) && !(input.actionData?.title && Object.keys(input.actionData.title).length) && ctx.now() - (ctx.self.session.goAt ?? 0) > 350))) || padBack)) { /* a menu pick's own click (pad A + click) landing after the menu closed is not BACKSPACE (creator 2026-12-08: "kicked me back to title screen") */ // back to PRESS START from the pause menu or the hangar, any time (creator 2026-11-18)
    if (padBack && !input.pressed.title && !s.menu && ctx.self.place !== "arcade" && (s.arcadePlan || s.arenaPlan)) { // B in the hangar: one step back, not the title (creator 2026-12-08: "hit b on the hangar to go back to the command or action modes and it kicked me back")
      if (s.arcadePlan && s.hangarFrom && FRAMES[s.hangarFrom]) { s.frame = s.hangarFrom; s.hangarFrom = null; s.screen = null; ctx.self.session.goAt = ctx.now(); tick(ctx); return; } // B in the MID-RUN hangar: straight back into the run as the mech you left in, like the manual's B (creator 2026-12-09)
      if (s.arcReq?.join) { s.arcadePlan=false; s.arcReq=null; s.arcJoinTo=null; s.screen="difficulty"; s.frontSel=0; tick(ctx); return; }
      if (s.arcadePlan && s.arcReq?.mode === "campaign") { s.storyNG = !!s.arcReq.ng; s.arcadePlan = false; s.arcReq = null; s.screen = "arcmode"; s.frontSel = s.arcMode === "command" ? 1 : 0; ctx.self.session.goAt = ctx.now(); ctx.self.session.goScr = s.screen; tick(ctx); return; }
      s.arcadePlan = false; s.arenaPlan = null; s.arcReq = null; s.screen = s.arcDiff ? "difficulty" : "arena"; s.frontSel = 0; ctx.self.session.goAt = ctx.now(); ctx.self.session.goScr = s.screen; tick(ctx); return; }
    if ((s.frame && s.menu) || (!s.frame && s.hangarFrom)) { s.askQuit = { at: ctx.now(), sel: 0 }; return; } // mid-run: ask first (creator 2026-12-09)
    if (s.menu) { s.menu = false; ctx.place.timeScale = 1; }
    s.frame = null; s.arenaPlan = null; s.screen = "title"; s.frontSel = 0; return;
  }
  if (!s.screen) return;
  if (ctx.now() - (s.menuFrom ?? -1e9) < 400) return; // the press that opened this menu from the pause is not a pick on it (creator 2026-11-21)
  const d = input.pressed.title ? input.actionData?.title ?? {} : null;
  if (d?.padGrid !== undefined) { s.padGrid = !!d.padGrid; s.padGridOn = s.screen; tick(ctx); return; } // the pad stepped into (or out of) the buttons beside a list (creator 2026-12-06)
  if (s.padGrid && s.padGridOn !== s.screen) s.padGrid = false;
  if (s.padGrid && !d) return; // while the pad walks the side buttons, the list underneath holds still; the page clicks the lit button
  if (d?.slotOp && s.screen === "difficulty") { // STORY SAVE SLOTS (creator 2026-11-28): three on this account; save, load, delete (copy is the page's clipboard)
    const st = !!s.arcStoryPick, SK = st ? "storySlots" : "arcadeSlots", OK = st ? "slotOn" : "arcSlotOn"; // ARCADE gets its own three (creator 2026-12-03)
    const i = Math.max(0, Math.min(3, d.i | 0)), SL = [...(s[SK] ?? [null, null, null, null])]; while (SL.length < 4) SL.push(null); // a 4th slot (creator 2026-12-06)
    if (d.slotOp === "save" && s.arcSave?.code && !!s.arcSave.story === st) { SL[i] = { code: s.arcSave.code, label: s.arcSave.label, frame: s.arcSave.frame ?? s.pwFrame ?? null, at: ctx.world.date }; s[OK] = i; s.slotMsg = `saved to slot ${i + 1}`; }
    else if (d.slotOp === "copied" && SL[i]) { SL[i] = { ...SL[i], copied: SL[i].code }; s.slotMsg = `slot ${i + 1} copied · paste it into PASSWORD any time`; } // a COPY press marks the slot safe (creator 2026-12-06)
    else if (d.slotOp === "del") { if (s.slotDel === i) { SL[i] = null; s.slotDel = null; if (s[OK] === i) s[OK] = null; s.slotMsg = `slot ${i + 1} wiped`; } else { s.slotDel = i; s.slotMsg = `press DELETE again to wipe slot ${i + 1}`; } }
    s[SK] = SL; tick(ctx); return; }
  if (s.ngAsk && s.screen) { const P = input.pressed ?? {}; let pick = d?.ngEnd ? 0 : d?.ngGo ? 1 : null; // "want the ending or NEW GAME+?" (creator 2026-12-08)
    if (pick == null) { const step = (P.w1 || P.w4 ? -1 : 0) + (P.w3 || P.w2 ? 1 : 0); if (step) { s.ngSel = ((s.ngSel ?? 1) + step + 2) % 2; ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-ui-tick.mp3", volume: 0.4 }, { audience: { player: ctx.self.id } }); } if (P.jump) pick = s.ngSel ?? 1; else if (P.hangar || P.special) pick = 1; }
    if (pick === 0) { s.ngAsk = null; s.pwOpen = false; s.storyNG = false; s.pwMsg = null; s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "arrest", rolls: s.arenaRolls?.arrest ?? null, n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; } /* THE ARREST, straight in (creator 2026-12-08) */
    else if (pick === 1) { s.ngAsk = null; s.pwOpen = false; s.ngPick = { sel: 1 + Math.max(0, NGD().findIndex((x) => x.id === (s.arcDiff ?? "normal"))) }; tick(ctx); } /* NEW GAME+ opens its own window over the menu (creator 2026-12-08) */
    return; }
  if (s.endCard && s.screen) { const P = input.pressed ?? {}, arr = s.endCard.kind === "arrest" || s.endCard.kind === "earth"; let pick = d?.endArrest || d?.endSun ? 0 : d?.endClose ? 1 : null;
    if (pick == null) { const step = (P.w1 || P.w4 ? -1 : 0) + (P.w3 || P.w2 ? 1 : 0); if (step && arr) { s.endSel = ((s.endSel ?? 0) + step + 2) % 2; ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-ui-tick.mp3", volume: 0.4 }, { audience: { player: ctx.self.id } }); } if (P.jump) pick = arr ? (s.endSel ?? 0) : 1; else if (P.hangar || P.special) pick = 1; }
    if (pick === 0 && s.endCard.kind === "earth") { const E = s.endCard; s.endCard = null; s.storyNG = false; s.pwMsg = null; if (E.frame && PICK_KEYS.includes(E.frame)) { s.hangarPick = PICK_KEYS.indexOf(E.frame) + 1; s.sheet = E.frame; } s.arcStoryPick = !!E.story; s.arcSave = { idx: SUN_IDX(), diff: E.diff ?? "normal", story: !!E.story, frame: E.frame ?? null, pw: true, flags: {}, label: "SUN" }; s.arcDiff = s.arcSave.diff; s.arenaPlan = null; s.arcadePlan = true; s.arcMode = "action"; s.arcReq = { mode: "campaign", diff: s.arcSave.diff, cont: true, n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; } /* an Earth clear code: on to the Sun (creator 2026-12-08) */
    else if (pick === 0 && arr) { s.endCard = null; s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "arrest", rolls: s.arenaRolls?.arrest ?? null, n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; }
    else if (pick != null) { s.endCard = null; s.ngPick = { sel: 1 + Math.max(0, NGD().findIndex((x) => x.id === (s.arcDiff ?? "normal"))) }; tick(ctx); }
    return; }
  if (d?.sunArrest && s.sunCard) { s.sunCard = null; s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "arrest", rolls: s.arenaRolls?.arrest ?? null, n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; return; } // the pasted sun code's THE ARREST (creator 2026-12-01)
  if (d?.sunClose && s.sunCard) { s.sunCard = null; tick(ctx); return; }
  if (s.sunCard && s.screen && !(d?.pw !== undefined)) { if (input.pressed.hangar || input.pressed.special) { s.sunCard = null; tick(ctx); return; }
    const P = input.pressed ?? {}, step = (P.w1 || P.w4 ? -1 : 0) + (P.w3 || P.w2 ? 1 : 0); // the game's own d-pad (w1 up, w2 right, w3 down, w4 left) steps the lit button: the card's state draws it (creator 2026-12-07: "go about it in a different way")
    if (step) { s.sunSel = ((s.sunSel ?? 0) + step + 2) % 2; ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-ui-tick.mp3", volume: 0.4 }, { audience: { player: ctx.self.id } }); }
    if (P.jump) { if ((s.sunSel ?? 0) === 0) { s.sunCard = null; s.sunSel = 0; s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "arrest", rolls: s.arenaRolls?.arrest ?? null, n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; } else { s.sunCard = null; s.sunSel = 0; tick(ctx); } }
    return; } // the card owns the pad while it is up; its buttons take the d-pad grid, B closes it (creator 2026-12-06)
  if (d?.pwLive !== undefined && s.screen === "difficulty") { const t = String(d.pwLive).toUpperCase().slice(0, 65536), v = decodeSave(t); s.pwTry = t; s.pwMsg = v && (v.ng || v.idx > 0 || (v.story && v.flags?.voy)) ? "good" : null; return; } // checks as they type: wrong says nothing till enter, right says CORRECT (creator 2026-12-08)
  if (d?.pw !== undefined && s.screen === "difficulty") { // a typed password rebuilds the checkpoint CONTINUE reads: mech, stage, flags (creator 2026-11-27)
    const v = decodeSave(d.pw); s.pwTry = String(d.pw).toUpperCase().slice(0, 65536);
    if (v?.story && (v.idx > 0 || v.flags?.voy) && !storyOwned(ctx,s)) { s.pwMsg = null; ctx.proposePurchase(ctx.self, "story-mode"); return; }
    if (v?.unl || v?.frame === "gato") s.unlocked = { ...(s.unlocked ?? {}), ...(v.unl ?? {}), ...(v.frame === "gato" ? { gato: true } : {}) }; // a code carries its unlocked mechs; a code flown in GatoRobo is her unlock (creator 2026-12-04)
    if (v?.ng && !(v.idx > 0 || v.flags?.voy)) { if (v.sun) s.clears = { ...(s.clears ?? {}), bonus: Math.max(1, s.clears?.bonus ?? 0), sunGate: Math.max(1, s.clears?.sunGate ?? 0) }; s.storyNG = true; s.pwMsg = "ng"; if (v.frame) { s.hangarPick = PICK_KEYS.indexOf(v.frame) + 1; s.sheet = v.frame; s.pwFrame = v.frame; } s.pwOpen = false; if (!(v.sun || v.flags?.arrest)) { s.endCard = { kind: "earth", diff: v.diff ?? "normal", story: !!v.story, frame: v.frame ?? null }; s.endSel = 0; tick(ctx); return; } /* an Earth clear code: its ending, then the Sun (creator 2026-12-08) */ s.ngAsk = { kind: v.flags?.arrest ? "arrest" : "sun", years: 1500 + (Array.from(s.pwTry).reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 48501, 7)) }; s.ngSel = 1; tick(ctx); return; } // a clear code asks: the ending again, or NEW GAME+ (creator 2026-12-08)
    if (!v || !(v.idx > 0 || (v.story && v.flags?.voy))) { s.pwMsg = "bad"; return; } // a story checkpoint on Neptune is stage 0 with its voyage (Savi 2026-11-29)
    { const OK = v.story ? "slotOn" : "arcSlotOn"; s[OK] = d.slot != null ? d.slot : null; }
    if(v.flags?.voy)v.flags.voy=checkpointVoyage(v);
    const ST = AR.story, lv = { ...v.lv }, mul = {};
    for (const k of Object.keys(ST?.train ?? {})) { lv[k] = lv[k] ?? 0; mul[k] = Math.round((1 + ST.train[k].step * lv[k]) * 1000) / 1000; }
    if (v.story) { s.storyLv = lv; s.storyMul = mul; s.storyPP = v.pp ?? 0; }
    if (v.aar) s.aarSeed = { ...v.aar, _at: ctx.now() }; if (v.execs?.length) s.execsCaught = [...new Set([...(s.execsCaught ?? []), ...v.execs])]; if (v.ngRuns) s.ngRuns = Math.max(s.ngRuns ?? 0, v.ngRuns); if (v.brass) { s.brassSeed = v.brass; s.brassNames = v.brass.names; s.brassTitles = v.brass.titles; } if (v.clears) s.clears = { ...(s.clears ?? {}), arcade: Math.max(s.clears?.arcade ?? 0, v.clears) }; // the code carries the AAR, caught executives, Arcade clears (creator 2026-11-30)
    const { lv: _l, pp: _p, frame, aar: _a, execs: _e, clears: _c, ngRuns: _n, brass: _b, ...save } = v;
    s.arcSave = { ...save, frame: frame ?? null, code: save.code ?? String(d.pw).toUpperCase().trim(), pw: true, label: `${v.idx + 1} ${String(v.flags?.voy?.planet ?? "").toUpperCase()}${v.story ? " · STORY" : ""}` };
    s[v.story ? "storySave" : "arcadeSave"] = s.arcSave; // a typed code lands in its own mode's CONTINUE (creator 2026-12-03)
    if (frame) { const n = PICK_KEYS.indexOf(frame) + 1; s.hangarPick = n; s.sheet = frame; s.pwFrame = frame; }
    s.pwMsg = "ok"; s.frontSel = s.arcFriend ? 1 : 0; tick(ctx); return; }
  const z = input.axes?.moveZ ?? 0, edge = z > 0.5 ? -1 : z < -0.5 ? 1 : 0; // s/w: moveZ "s/w" reads -1 on s
  let move = 0;
  if (edge && edge !== ss.zEdge) move = edge; ss.zEdge = edge;
  if (input.pressed.w1) move = -1; if (input.pressed.w3) move = 1; // d-pad up / down
  let ok = input.pressed.jump || input.pressed.fire || input.pressed.menu;
  let back = input.pressed.hangar || input.pressed.special;
  if (ss.navScr !== s.screen) { ss.navScr = s.screen; ss.navAt = ctx.now(); } // one press, one step on every menu: a screen that just changed ignores A and B for a breath, so a doubled press never skips forward and back to the title (creator 2026-12-07: "unify the menu structure")
  if (s.screen !== "tutorial" && (ok || back) && ctx.now() - (ss.navAt ?? 0) < 300) { ok = false; back = false; }
  if (s.ngPick && s.screen) { const L = NGD(), N = L.length + 2; let go = d?.ngDiff ?? null; // NEW GAME+ window owns the pad: one cursor, its own (creator 2026-12-08: "the double cursor is here again, unify it")
    if (d?.ngHover != null) { s.ngPick = { sel: d.ngHover }; return; }
    if (d?.ngMode === "story" && !storyOwned(ctx, s)) { s.storyGate = { early: true }; ctx.proposePurchase(ctx.self, "story-mode"); return; }
    if (d?.ngMode) { s.arcStoryPick = d.ngMode === "story"; s.ngPick = { sel: 0 }; tick(ctx); return; }
    if (d?.ngCancel) { s.ngPick = null; ss.navAt = ctx.now(); tick(ctx); return; }
    const k0 = s.ngPick.sel ?? 1, lr = (input.pressed.w2 ? 1 : 0) - (input.pressed.w4 ? 1 : 0);
    if (go == null) { if (move) { s.ngPick = { sel: (k0 + move + N) % N }; tick(ctx); }
      if (lr && k0 === 0) { s.arcStoryPick = lr > 0; tick(ctx); }
      if (back) { s.ngPick = null; ss.navAt = ctx.now(); tick(ctx); return; }
      if (ok) { if (k0 === 0) { s.arcStoryPick = !s.arcStoryPick; tick(ctx); return; } if (k0 === N - 1) { s.ngPick = null; ss.navAt = ctx.now(); tick(ctx); return; } go = L[k0 - 1]?.id; } }
    if (go && s.arcStoryPick && !storyOwned(ctx,s)) { ctx.proposePurchase(ctx.self,"story-mode"); return; }
    if (go) { s.ngPick = null; s.arcDiff = go; s.storyNG = true; s.pwMsg = null; s.screen = "arcmode"; s.frontSel = 1; } /* NG+ goes through ACTION / COMMAND like any run, COMMAND first so the SKS Arcadia flies with you (creator 2026-12-08: "WHERE IS THE SKS ARKADIA") */
    return; }
  if (s.aarView) { if (back) { s.aarView = null; ss.navAt = ctx.now(); tick(ctx); } return; } // the RECORDS card owns the pad while open: A presses its tabs only, never CONTINUE behind it; B closes it (creator 2026-12-07: "pick a tab and it shoots me forward to the hangar")
  if (s.screen === "gallery") return gallery(ctx, s, ss, input, d, ok, back, move);
  if (s.screen === "tutorial") return tutorial(ctx, s, ss, input, d, ok, back, move);
  if (s.screen === "manual") return manual(ctx, s, ss, input, d, ok, back, move);
  if (s.screen === "title") {
    if (ok || d?.go === "start") {
      // Older pilots have either the original seen flag or a saved page (including page zero).
      if (s.tutSeen || s.tutPage != null || s.arcSave || s.storySave || s.arcadeSave || s.pickedAt != null) return tutDone(ctx, s);
      beginTraining(s); tick(ctx);
    }
    return;
  }
  if (d?.tut != null || d?.go === "start") return; // late button event from the previous screen
  if (s.pwOpen && s.screen !== "difficulty") { s.pwOpen = false; s.pwEdit = false; }
  if (!s.pwOpen && s.pwEdit) s.pwEdit = false;
  if (s.screen === "difficulty" && s.pwOpen && !(d?.go || d?.hover != null)) { // PASSWORD opened wide: the d-pad walks the code box, the 4 slots and CLOSE (creator 2026-12-06)
    const N = 6, sel = s.pwSel ?? 0;
    if (s.pwEdit && (d?.pw !== undefined || d?.pwKeys)) { s.pwEdit = false; if (d.pwKeys) { s.pwFocus = (s.pwFocus ?? 0) + 1; tick(ctx); return; } }
    if (s.pwEdit) { // d-pad typing, like an old cartridge password screen: ◀ ▶ pick a sign, ▲ ▼ roll it, X erases, A enters, B steps out (creator 2026-12-06)
      const AL = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", raw = String(s.pwTry ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "").split("");
      const grp = (r) => r.join("").replace(/(.{4})(?=.)/g, "$1-");
      let c = Math.max(0, Math.min(raw.length, s.pwCur ?? raw.length));
      const x = input.axes?.moveX ?? 0, xe = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; let mx = 0; if (xe && xe !== ss.pxEdge) mx = xe; ss.pxEdge = xe;
      if (input.pressed.w4) mx = -1; if (input.pressed.w2) mx = 1;
      if (back) { s.pwEdit = false; tick(ctx); return; }
      if (ok) { s.pwEdit = false; return onInput(ctx, { ...input, pressed: { title: true }, actionData: { title: { pw: grp(raw) } } }); }
      if (input.pressed.prevWeapon || input.pressed.descend) { if (raw.length) { const k = c >= raw.length ? raw.length - 1 : c; raw.splice(k, 1); c = Math.min(k, raw.length); } s.pwTry = grp(raw); s.pwCur = c; s.pwMsg = null; tick(ctx); return; }
      if (mx) { c = Math.max(0, Math.min(Math.min(raw.length, 399), c + mx)); s.pwCur = c; tick(ctx); return; }
      if (move) { if (c >= raw.length) raw.push(move > 0 ? AL[0] : AL[AL.length - 1]); else { const i = Math.max(0, AL.indexOf(raw[c])); raw[c] = AL[(i - move + AL.length) % AL.length]; } s.pwTry = grp(raw); s.pwCur = c; { const v = decodeSave(s.pwTry); s.pwMsg = v && (v.ng || v.idx > 0 || (v.story && v.flags?.voy)) ? "good" : null; } tick(ctx); return; }
      return;
    }
    if (back || d?.pwClose) { s.pwOpen = false; tick(ctx); return; }
    if (typeof d?.pwSel === "number") { s.pwSel = Math.max(0, Math.min(N - 1, d.pwSel)); tick(ctx); return; }
    if (move) { s.pwSel = (sel + move + N) % N; tick(ctx); return; }
    if (!ok) { if (d && (d.pw !== undefined || d.slotOp)) {} else return; }
    else {
      if (sel === 0) { s.pwEdit = true; s.pwCur = String(s.pwTry ?? "").replace(/[^0-9A-Za-z]/g, "").length; s.pwFocus = (s.pwFocus ?? 0) + 1; tick(ctx); return; }
      if (sel === N - 1) { s.pwOpen = false; tick(ctx); return; }
      const i = sel - 1, SL = s[s.arcStoryPick ? "storySlots" : "arcadeSlots"] ?? [], v = SL[i];
      const fake = (t) => onInput(ctx, { ...input, pressed: { title: true }, actionData: { title: t } });
      if (v?.code) { fake({ pw: v.code, slot: i }); s.pwOpen = false; tick(ctx); return; }
      if (s.arcSave?.code && !!s.arcSave.story === !!s.arcStoryPick) return fake({ slotOp: "save", i });
      return;
    }
  }
  const list = s.screen === "menu" ? FRONT.menu : s.screen === "arena" ? AR.arena.stages : s.screen === "difficulty" ? [...(s.arcFriend ? [{ id: "join" }] : []), ...(s.arcSave ? [{ id: "continue" }] : []), ...(s.ngCode && !s.storyNG ? [{ id: "ngplus" }] : []), ...mercRows(s), { id: "password" }, ...AR.difficulty.filter((d) => !d.hidden), { id: "back", label: "BACK" }] : s.screen === "arcmode" ? ARC_MODES : FRONT.desk;
  if (move) { s.frontSel = ((s.frontSel ?? 0) + move + list.length) % list.length; tick(ctx); }
  if (d?.hover != null) s.frontSel = d.hover;
  if (s.screen === "menu" && list[s.frontSel ?? 0]?.id === "size") { // MENU & TEXT SIZE (creator 2026-11-30): ◀ ▶ shrink or grow, A grows and wraps
    const x = input.axes?.moveX ?? 0, xe = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; let st = 0; if (xe && xe !== ss.szEdge) st = xe; ss.szEdge = xe;
    if (input.pressed.w4) st = -1; if (input.pressed.w2) st = 1; /* dpadLeft = w4, dpadRight = w2 */ if (ok || d?.go === "size") st = st || 2;
    if (st) { const L = [0.8, 0.9, 1, 1.15, 1.3, 1.5], i = Math.max(0, L.indexOf(s.uiSize ?? 1)); s.uiSize = st === 2 ? L[(i + 1) % L.length] : L[Math.max(0, Math.min(L.length - 1, i + st))]; tick(ctx); return; }
  }
  const pickId = d?.go ?? (ok ? list[s.frontSel ?? 0]?.id : null);
  if (back && s.screen === "arcmode") { s.screen = "difficulty"; s.frontSel = s.arcSave ? 0 : defaultDifficulty(s); tick(ctx); return; } // B / H: back to the difficulty (creator 2026-11-26)
  if (back && (s.screen === "desk" || s.screen === "arena" || s.screen === "difficulty")) return go(ctx, s, "back");
  if (back && s.screen === "menu") { s.screen = "title"; return; }
  if (pickId && ss.goScr !== undefined && ss.goScr !== s.screen && ctx.now() - (ss.goAt ?? 0) < 350) return; // one confirm, one screen: a doubled A (pad + click) right after a screen change is dropped, so ARCADE never falls through into the ARENA desk (creator 2026-12-07)
  if (pickId) { const from = s.screen; go(ctx, s, pickId); if (s.screen !== from) { ss.goAt = ctx.now(); ss.goScr = s.screen; } }
}
function gallery(ctx, s, ss, input, d, ok, back, move) { // left/right flips cards; zoomed in, the stick and d-pad pan (creator 2026-11-19)
  const deck=galleryItems(), n = deck.length, z = s.galZoom ?? 0, unit=deck[s.galSel??0];
  if(!s.galStand && !s.cine){
    if(unit?.home && (d?.leaf!=null || input.pressed.nextWeapon || input.pressed.prevWeapon)) {
      s.galLeaf=d?.leaf!=null?Math.min(2,Math.max(0,d.leaf|0)):((s.galLeaf??0)+(input.pressed.prevWeapon?2:1))%3;
      s.galZoom=0; s.galPan={x:.5,y:.5};tick(ctx);return;
    }
    if(unit?.home && d?.gal==='dossier'){
      const items=manualItems(), index=items.findIndex(x=>x.id===unit.foe);
      if(index>=0){s.manFrom='gallery';s.manSel=index;s.manPage=[1,2,0][s.galLeaf??0];s.manClosedAt=0;s.screen='manual';tick(ctx);}return;
    }
    if(!unit?.home && (d?.gal==='gods'||input.pressed.melee)){
      s.galReturn=s.galSel??0;s.galLeaf=0;s.galSel=deck.findIndex(x=>x.home);s.galZoom=0;s.galPan={x:.5,y:.5};tick(ctx);return;
    }
  }
  if (s.cine) return cineInput(ctx, s, ss, input, d, ok, back);
  if (input.pressed.menu || d?.gal==='radio') {
    s.galRadioOpen=!(s.galRadioOpen || s.musicList || s.musicGenreOpen);
    if(!s.galRadioOpen){s.musicList=false;s.musicGenreOpen=false;}
    tick(ctx);return;
  }
  if ((s.galSel ?? 0) > n - 1) s.galSel = n - 1; // the screen clamps the pick; input reads the same card (Savi 2026-11-28)
  if (galleryItems()[s.galSel ?? 0]?.cine && (ok || d?.gal === "zoom" || d?.cine === "open")) { s.cine = { at: ctx.now(), pos: null, mute: !!ss.cineMute }; cineSound(ctx, ss, s); tick(ctx); return; } // the ending cinematic's card: A plays it
  if (s.galStand && galleryItems()[s.galSel ?? 0]?.frame === "beetle" && (d?.gal === "chimes" || input.pressed.melee)) {
    ss.chimePreview = ctx.now()+1400;
    ctx.emit("playSound", {clip:FRAMES.beetle.chimes.sound,volume:.43,mode:"restart"}, {audience:{player:ctx.self.id}});
    return;
  }
  if (d?.gal === "anim") { s.galAnim = !s.galAnim; tick(ctx); return; } // the armory's ANIMATE: loop the attack on the 3D stand (creator 2026-12-09)
  if (d?.gal === "stand" || input.pressed.nextWeapon || input.pressed.prevWeapon) { if (galleryItems()[s.galSel ?? 0]?.frame || galleryItems()[s.galSel ?? 0]?.ship || s.galStand) { s.galStand = !s.galStand; s.galZoom = 0; tick(ctx); } return; } // Y / E / Q: card art or the 3D stand
  if (typeof d?.spin === "number") { ss.standYaw = (ss.standHeld ? ss.standYaw ?? 0 : ss.standA ?? 0) + d.spin; ss.standHeld = true; return; } // right stick turns the stand; once touched the slow spin stops (creator 2026-11-19)
  if (s.galStand && (input.pressed.dodge || ok || d?.gal === "zoom")) { ss.standZ = Math.max(0, Math.min(STAND_R.length - 1, (ss.standZ ?? 0) + (input.pressed.dodge ? 1 : -1))); tick(ctx); return; } // the stand: LT pulls the camera back, A moves it in (creator 2026-11-19)
  if (input.pressed.dodge) { if (s.galZoom) { s.galZoom = s.galZoom - 1; if (!s.galZoom) s.galPan = { x: 0.5, y: 0.3 }; tick(ctx); } return; } // LT steps the card zoom back out (creator 2026-11-19)
  if (back || d?.gal === "back") { s.galStand = false; s.screen = "menu"; s.frontSel = FRONT.menu.findIndex((m) => m.id === "gallery"); tick(ctx); return; }
  const x = input.axes?.moveX ?? 0, xe = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; let mx = 0;
  if (xe && xe !== ss.xEdge) mx = xe; ss.xEdge = xe;
  if (input.pressed.w4) mx = -1; if (input.pressed.w2) mx = 1;
  const flip = (k) => { s.galSel = ((s.galSel ?? 0) + k + n) % n; s.galZoom = 0; s.galPan = { x: 0.5, y: 0.3 }; tick(ctx); };
  if (d?.gal === "prev") return flip(-1);
  if (d?.gal === "next") return flip(1);
  if (typeof d?.gal === "number") { s.galSel = Math.max(0, Math.min(n - 1, d.gal)); s.galZoom = 0; s.galPan = { x: 0.5, y: 0.3 }; tick(ctx); return; }
  if (d?.gal === "zoom" || ok) { s.galZoom = (z + 1) % ZOOMS.length; if (d?.at) s.galPan = { x: d.at.x, y: d.at.y }; tick(ctx); return; }
  if (!z) { if (mx || move) flip(mx || move); return; }
  if (mx || move) { const p = s.galPan ?? { x: 0.5, y: 0.3 }; s.galPan = { x: Math.max(0, Math.min(1, p.x + mx * 0.2)), y: Math.max(0, Math.min(1, p.y + move * 0.2)) }; }
}
const CINE_DESTINY = "/cdn/value.4e59e273fc11a29f955ed326f6d5ffd4399b5dff4c1ce5cda41bc5072560cd9c.mp3", CINE_HORIZONS = "/cdn/value.884f8c75fb14482f460eb800a9dae2ee359bf2b480df4e8f4938692768c9b093.mp3"; // creator 2026-11-28: Echoes of Destiny carries the ending, Eternal Horizons while the healing rolls out
export const cineSeg = (pos) => { const F = AR.finale ?? {}, C = F.cinema ?? {}; return pos < (C.f ?? 43400) ? 0 : pos < (F.cinemaMs ?? 61500) ? 1 : 2; }; // 0 destiny, 1 the heal map: horizons, 2 the credit roll: destiny again
const CINE_LEN = () => { const F = AR.finale ?? {}, CM = F.cinemaMs ?? 61500; return Math.max(CM + 39000 * (F.creditSlow ?? 1.8) + 3000, CM + ((F.destinySec ?? 131.2) - (F.cinema?.e ?? 20000) / 1000) * 1000 + 2000); };
function cineSound(ctx, ss, s) { // the ending's songs ride the radio (theme-music.js): it reads s.cine for play, pause, seek and mute
  if (ss.cineSnd != null) { ctx.emit("stopSound", { soundId: ss.cineSnd }, { audience: { player: ctx.self.id } }); ss.cineSnd = null; }
  ss.cineSeg = s.cine ? cineSeg(ctx.now() - s.cine.at) : null;
}
function cineInput(ctx, s, ss, input, d, ok, back) { // the gallery cinematic player (creator 2026-11-26)
  const L = CINE_LEN(), now = ctx.now(), c = s.cine, pos = Math.max(0, Math.min(L, c.pos ?? now - c.at));
  const seek = (t) => { t = Math.max(0, Math.min(L, t)); s.cine = c.pos != null ? { ...c, pos: t } : { ...c, at: now - t }; };
  const a = d?.cine;
  if (back || a === "close") { s.cine = null; cineSound(ctx, ss, s); tick(ctx); return; }
  if (a === "play" || ok) { if (c.pos != null || pos >= L) s.cine = { ...c, pos: null, at: now - (pos >= L ? 0 : pos) }; else s.cine = { ...c, pos }; cineSound(ctx, ss, s); tick(ctx); return; }
  if (a === "mute" || input.pressed.w1) { s.cine = { ...c, mute: !c.mute }; ss.cineMute = s.cine.mute; cineSound(ctx, ss, s); tick(ctx); return; }
  if (a === "start") { seek(0); tick(ctx); return; }
  if (a === "rew" || input.pressed.w4) { seek(pos - 5000); tick(ctx); return; }
  if (a === "fwd" || input.pressed.w2) { seek(pos + 5000); tick(ctx); return; }
  if (a && typeof a === "object" && typeof a.seek === "number") { seek(a.seek); return; }
  const x = input.axes?.moveX ?? 0, last = ss.cineIn ?? now; ss.cineIn = now; // the stick scrubs like an analogue dial: further over, faster (up to 12x)
  if (Math.abs(x) > 0.2) seek(pos + x * Math.min(120, now - last) * 12);
}
function tutorial(ctx, s, ss, input, d, ok, back, move) { // basic training: left/right or W/S flips, A/space next, B/H skips (creator 2026-11-24)
  const n = TUT.pages.length, at = s.tutPage ?? 0;
  if (TUT.pages[at]?.pad && (d?.tut === "glyphs" || input.pressed.prevWeapon)) { cycleGlyphs(s); tick(ctx); return; }
  if (TUT.pages[at]?.pad && (d?.tut === "options" || input.pressed.nextWeapon)) { ctx.emit("openSettings", {page:"keys"}); return; }
  const x = input.axes?.moveX ?? 0, xe = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; let mx = 0;
  if (xe && xe !== ss.xEdge) mx = xe; ss.xEdge = xe;
  if (input.pressed.w4) mx = -1; if (input.pressed.w2) mx = 1;
  const to = (i) => { s.tutPage = Math.max(0, Math.min(n - 1, i)); tick(ctx); };
  if (d) { if (d.tut === "prev") return to(at - 1); if (d.tut === "next") return at >= n - 1 ? tutDone(ctx, s) : to(at + 1); if (d.tut === "skip") return tutDone(ctx, s); if (typeof d.tut === "number") return to(d.tut); return; }
  if (back) return tutDone(ctx, s);
  if (ok) return at >= n - 1 ? tutDone(ctx, s) : to(at + 1);
  if (mx || move) to(at + (mx || move));
}
function beginTraining(s) {
  s.tutSeen = true; // opening counts, including a skip or disconnect before the last page
  s.screen = "tutorial"; s.tutPage = 0; s.storyGate = null;
}
function tutDone(ctx, s) {
  // No mode is picked yet. Even a fast string of A taps should stop on the menu.
  s.screen = "menu"; s.frontSel = Math.max(0, FRONT.menu.findIndex(m => m.id === "arcade"));
  s.menuFrom = Math.round(ctx.now());
  ctx.self.session.navScr = "menu"; ctx.self.session.navAt = ctx.now();
  tick(ctx);
}
function manual(ctx, s, ss, input, d, ok, back, move) { // the field manual: W/S / d-pad up-down picks a unit, A/D / d-pad left-right or A/space pages, B/H back (creator 2026-11-26)
  if (input.pressed.menu) { s.galRadioAt = Math.round(ctx.now()); tick(ctx); return; } // START in the field manual: the radio pops up in the middle, then tucks away (creator 2026-11-30)
  const items = manualItems(), n = items.length;
  if (!n && !back && d?.go!=="back") {manLoad(); return;}
  const x = input.axes?.moveX ?? 0, xe = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; let flip = 0;
  if (xe && xe !== ss.xEdge) flip = xe; ss.xEdge = xe;
  if (input.pressed.w2) flip = 1; if (input.pressed.w4) flip = -1;
  const pages = () => items[s.manSel ?? 0]?.pages?.length ?? 1;
  if (move) { s.manSel = ((s.manSel ?? 0) + move + n) % n; s.manPage = 0; tick(ctx); }
  if (d?.manSel != null) { s.manSel = Math.max(0, Math.min(n - 1, d.manSel)); s.manPage = 0; tick(ctx); }
  if (d?.manPage != null) flip = d.manPage;
  if (ok && !d) flip = 1;
  if (flip) { s.manPage = ((s.manPage ?? 0) + flip + pages()) % pages(); tick(ctx); }
  if (back || d?.go === "back") { s.manClosedAt = ctx.now(); /* the ending card reads this so the same B press never also leaves for the title (creator 2026-12-03) */ const from = s.manFrom ?? null; s.screen = from === "manual" ? null : from; s.manFrom = null; if (!s.screen && s.frame && ctx.place.state?.arc?.phase === "contact") { s.menu = false; s.pauseSel = 0; s.goGen = ctx.place.state?.pz?.gen ?? s.goGen; ctx.place.timeScale = 1; } /* left mid alien talk: straight back to the talk, no pause list in between (creator 2026-12-09) */ else if (!s.screen && s.frame) { s.menu = true; s.pauseSel = 7; } /* mid-run: back onto the frozen pause list, FIELD MANUAL still lit (creator 2026-12-08: "sent me to main menu instead") */ if (s.screen === "menu") s.frontSel = Math.max(0, FRONT.menu.findIndex((m) => m.id === "manual")); tick(ctx); }
}
function tick(ctx) { ctx.emit("playSound", { clip: UI_SOUND.tick, position: ctx.self.feetPosition, volume: 0.5 }, { audience: { player: ctx.self.id } }); }
function go(ctx, s, id) {
  if (s.screen === "menu" && FRONT.menu.find((m) => m.id === id)?.locked) { tick(ctx); return; } // a locked item only ticks
  ctx.emit("playSound", { clip: UI_SOUND.confirm, position: ctx.self.feetPosition, volume: 0.7 }, { audience: { player: ctx.self.id } });
  if (FRONT.menu.find((m) => m.id === id)?.locked) return; // greyed out: coming soon (creator 2026-11-22)
  if (id === "tutorial") return beginTraining(s); // replay from mode select
  if (id === "demo") { s.arenaPlan = null; s.screen = null; if (ctx.self.place !== "main") ctx.cross(ctx.self, "main"); return; }
  if (id === "arena") { s.screen = "arena"; s.frontSel = 0; return; } // ARENA is a menu of environments (creator 2026-11-23)
  if (s.screen === "arena" && id === "pit") { s.screen = "desk"; s.frontSel = 0; return; } // THE PIT keeps its desk
  const OWNER_DEV = ctx.world.mode === "dev" && ctx.place.players.find((p) => p.id === ctx.self.id)?.userId === "pa_c0caa92c04284472be8336c618351212"; // the creator tests the finales in the build room without the clears (creator 2026-11-30)
  if (s.screen === "arena" && id === "arrest" && !OWNER_DEV && (s.clears?.warrant ?? 0) < (AR.warrant?.finale?.unlock ?? 1) && !(s.clears?.bonus > 0)) { tick(ctx); return; } /* the bonus round opens it too, no hexagon needed (creator 2026-12-01) */ // the finale waits for a served warrant
  if (s.screen === "arena" && id === "arrest") { s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "arrest", rolls: s.arenaRolls?.arrest ?? null, n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; return; }
  if (s.screen === "arena" && id === "warrant" && !OWNER_DEV && (s.clears?.arcade ?? 0) < (AR.warrant?.unlock ?? 1)) { tick(ctx); return; } // post-game: the warrant waits for a beaten Arcade (creator 2026-11-26)
  if (s.screen === "arena" && id === "warrant") { s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "warrant", rolls: s.arenaRolls?.warrant ?? null, type: AR.warrant?.type ?? "enemy-ship", n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; return; }
  if (s.screen === "arena" && id !== "back" && !arenaOpen(s, id, OWNER_DEV)) { s.arenaGate = { id }; ctx.proposePurchase(ctx.self, GATE.buy ?? "arena-pass"); return; } // a locked battlefield: clear its leg, or the pass opens it early (creator 2026-12-09)
  if (s.screen === "arena") s.arenaGate = null;
  if (s.screen === "arena" && id !== "back") { s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: id === "quick" ? "quick" : "arena", type: id === "quick" ? null : id, ...(s.arenaRolls?.[id] && Object.keys(s.arenaRolls[id]).length ? { rolls: s.arenaRolls[id] } : {}), n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; return; } // a stage to fight in: on to the hangar, then the arcade field
  if (id !== "story") s.storyGate = null;
  if (id === "story" && !storyOwned(ctx, s)) { s.storyGate = { early: !!(s.storySave || (s.storySlots ?? []).some(Boolean) || s.clears?.story) }; ctx.proposePurchase(ctx.self, "story-mode"); return; } // STORY MODE is the purchase (creator 2026-12-09); owners and editors buy free
  if (id === "story") { s.arcSave = s.storySave ?? (s.arcSave?.story ? s.arcSave : null); s.arcStoryPick = true; s.arcFriend = arcFriend(ctx,true); s.screen = "difficulty"; s.frontSel = s.arcSave || s.arcFriend ? 0 : defaultDifficulty(s); return; } // STORY MODE (creator 2026-11-27): the long voyage on the campaign engine
  if (id === "arcade") { s.arcStoryPick = false; s.arcFriend = arcFriend(ctx,false); } // JOIN FRIEND (creator 2026-11-26): a pilot already flying the Arcade run
  if (s.screen === "difficulty" && id === "join") {
    const F=arcFriend(ctx,!!s.arcStoryPick);
    if(!F || F.id!==s.arcFriend?.id){ s.arcFriend=F; s.frontSel=0; tick(ctx); return; }
    if(F.story && !storyOwned(ctx,s)){ ctx.proposePurchase(ctx.self,'story-mode'); return; }
    s.arcDiff=F.diff; s.arcMode=F.cmd?'command':'action'; s.arenaPlan=null;
    s.arcadePlan=true; s.arcJoinTo=null; s.storyNG=false;
    s.arcReq={mode:'campaign',join:F.id,story:F.story,cmd:F.cmd,diff:F.diff,n:(s.arcReq?.n??0)+1};
    s.screen=null; return;
  }
  if (id === "arcade") { s.arcStoryPick = false; s.arcSave = s.arcadeSave ?? (s.arcSave && !s.arcSave.story ? s.arcSave : null); s.screen = "difficulty"; s.frontSel = s.arcSave || s.arcFriend ? 0 : defaultDifficulty(s); return; } // ARCADE asks the difficulty first (creator 2026-11-24)
  if (s.screen === "difficulty" && id === "ngplus") { s.storyNG = true; s.pwMsg = "ng"; s.frontSel = (s.arcFriend ? 1 : 0) + 1; tick(ctx); return; } // NEW GAME+ in one press after a clear; the code stays for later (creator 2026-11-30)
  if (s.screen === "difficulty" && /^merc\d$/.test(id)) { const i = +id.slice(4); if (i < slotsOf(s)) { const m = [...(s.mercs ?? [])]; m[i] = nextMerc(m[i]); s.mercs = m; } tick(ctx); return; } // A cycles that slot's mech (creator 2026-12-09)
  if (s.screen === "difficulty" && id === "mercbuy") { if (!s.pilotGift) ctx.proposePurchase(ctx.self, MERC_BUY); return; } // one more merc slot, for good
  if (s.screen === "difficulty" && id === "password") { s.pwOpen = true; s.pwSel = 0; tick(ctx); return; } // A on PASSWORD opens it wide for the d-pad (creator 2026-12-06)
  if (s.screen === "difficulty" && id === "continue" && s.arcSave) { s.storyNG = false; /* a leftover NG+ arming never hides or taints CONTINUE (creator 2026-12-10: "where is the continue button?") */ const fk = s.arcSave.frame; if (fk && PICK_KEYS.includes(fk)) { s.hangarPick = PICK_KEYS.indexOf(fk) + 1; s.sheet = fk; if (fk === "mimi") s.pwFrame = fk; } /* the mech you saved with waits in the hangar (creator 2026-12-03) */ s.arcDiff = s.arcSave.diff; s.arenaPlan = null; s.arcadePlan = true; s.arcMode = s.arcSave.cmd ? "command" : "action"; s.arcReq = { mode: "campaign", diff: s.arcSave.diff, cont: true, ...(s.arcSave.cmd ? { cmd: true } : {}), ...(s.arcSave.ng ? { ng: true } : {}), ...(s.arcSave.story ? { story: true } : {}), n: (s.arcReq?.n ?? 0) + 1 }; s.screen = null; return; } // CONTINUE: the stage you last reached (Savi 2026-11-25)
  if (s.screen === "difficulty" && id !== "back" && id !== "continue" && id !== "ngplus") { s.arcDiff = id; s.screen = "arcmode"; s.frontSel = s.arcMode === "command" ? 1 : 0; return; } // then the mode: ACTION or COMMAND (creator 2026-11-26)
  if (s.screen === "arcmode" && s.arcStoryPick && (id === "action" || id === "command") && !storyOwned(ctx,s)) { ctx.proposePurchase(ctx.self,"story-mode"); return; }
  if (s.screen === "arcmode" && (id === "action" || id === "command")) { s.arcMode = id; s.arenaPlan = null; s.arcadePlan = true; s.arcReq = { mode: "campaign", diff: s.arcDiff ?? "normal", ...(id === "command" ? { cmd: true } : {}), ...(s.arcStoryPick ? { story: true } : {}), ...(s.storyNG ? { ng: true } : {}), n: (s.arcReq?.n ?? 0) + 1 }; s.storyNG = false; if (s.arcStoryPick) s.slotOn = null; s.screen = null; return; } // ARCADE: pick a mech in the hangar, the launch carries you to Neptune (creator 2026-11-23)
  if (id === "back") { if (s.screen === "desk") { s.screen = "arena"; s.frontSel = 0; return; } const from = s.screen === "difficulty" ? (s.arcStoryPick?"story":"arcade") : "arena"; s.screen = "menu"; s.frontSel = FRONT.menu.findIndex((m) => m.id === from); return; }
  if (id === "irl") { s.arenaPlan = null; s.screen = null; s.irlGo = true; if (ctx.self.place !== "practice") ctx.cross(ctx.self, "practice"); return; } // the IRL test track: its own door, Gate 2 waiting (creator 2026-11-21)
  if (id === "manual") { s.manFrom = s.screen; s.screen = "manual"; s.manSel = s.manSel ?? 0; s.manPage = 0; return; } // the field manual (creator 2026-11-26)
  if (id === "gallery") { s.screen = "gallery"; s.galSel = s.galSel ?? 0; s.galZoom = 0; s.galPan = { x: 0.5, y: 0.3 }; return; }
  s.arenaPlan = id; s.screen = null; // on to the hangar; the launch carries them to THE PIT (update below)
}
export function update(ctx) {
  const s = ctx.self.state, ss = ctx.self.session, now = ctx.now();
  if(s.screen==='manual'||s.screen==='gallery'){
    if(!manP)manLoad(); ss.shelfOpen=true;
  }else if(ss.shelfOpen){ss.shelfOpen=false;freeDossiers?.();}
  if (s.cine && s.cine.pos == null && !s.cine.mute && ss.cineSeg !== cineSeg(now - s.cine.at)) cineSound(ctx, ss, s); // the song swaps at the heal map and back at the credit roll
  if (!ss.booted) { ss.booted = true; if (s.menuFrom != null) s.menuFrom = null; if (s.storyTrain && ctx.self.place !== "arcade") s.storyTrain = null; if (s.toHangar && ctx.self.place === "main") { s.toHangar = false; } else if (!s.frame) { s.screen = "title"; s.arenaPlan = null; } else if (s.screen && s.screen !== "arena" && s.screen !== "difficulty" && s.screen !== "arcmode") s.screen = null; } // back from an arena fight, the arena menu stays up // a fresh visit starts at PRESS START
  if((s.screen==='menu'||s.screen==='difficulty') && !s.pwOpen && now>=(ss.friendScan??0)) {
    ss.friendScan=now+750;
    const F=s.screen==='menu' ? (arcFriend(ctx,false)??arcFriend(ctx,true)) : arcFriend(ctx,!!s.arcStoryPick);
    if(JSON.stringify(s.arcFriend??null)!==JSON.stringify(F)) {
      // Preserve the row under the cursor if a run starts or ends while choosing.
      if(s.screen==='difficulty')s.frontSel=Math.max(0,(s.frontSel??0)+(F?1:0)-(s.arcFriend?1:0));
      s.arcFriend=F;
    }
  }
  // One camera cut on entry. Menu navigation needs no per-tick cut or teardown.
  const paper = flatDeck(ctx, ctx.self.place), rec = FRONT.recDeckAt?.[ctx.self.place] ?? FRONT.recDeck;
  if (ss.deckParked && ss.paper === paper && !s.toHangar && !s.frame && deckPanel(s) && ctx.self.place === "main" && Math.abs((ctx.view.camera?.eye?.y ?? -9999) - (paper ? 120 : rec.y+3.2)) < .01) return;
  ss.deckParked = false;
  if (ctx.self.place === "practice" && !s.frame && !s.screen && (s.arcadePlan || s.arenaPlan)) { s.toHangar = true; ctx.cross(ctx.self, "main"); return; } // the track has no hangar: an Arcade or PIT pick walks to the one in main (player report 2026-11-26)
  if (ctx.self.place === "main" && s.toHangar && ss.booted) s.toHangar = false;
  if (ctx.self.place === "practice" && !s.frame && !s.screen && !s.irlGo) { s.screen = "menu"; s.frontSel = FRONT.menu.findIndex((m) => m.id === "irl"); } // the IRL track has no hangar: without a mech it's the main menu (creator 2026-11-21)
  if (s.screen === "gallery" && s.galStand) return stand(ctx, s, ss, now);
  standClear(ctx, ss); bayClear(ctx, ss);
  if (hangarView(ctx, s, ss, now)) return; // the Arcadia hangar menu: tilted view on your mech, then the catapult (creator 2026-11-29)
  if (deckPanel(s)) {
    ss.paper = paper;
    ctx.view.camera = paper ? { eye:{x:0,y:120,z:0}, aim:{x:0,y:140,z:-1}, fov:30, cut:true }
      : { eye:{x:rec.x+12,y:rec.y+3.2,z:rec.z+18}, aim:{x:rec.x-4,y:rec.y+6.5,z:rec.z+2}, fov:64, cut:true };
    ss.frontCam = true; ss.deckParked = true; return;
  }
  if (s.screen === "desk") { // the office: looking down at the desk, a breath of sway
    const t = now / 1000; ctx.view.camera = { eye: { x: O.x - 1.4 + Math.sin(t * 0.3) * 0.05, y: O.y + 1.8, z: O.z + 1.7 }, aim: { x: O.x + 0.2, y: O.y + 0.6, z: O.z - 1.0 }, fov: 62 }; ss.frontCam = true; return;
  }
  if (ss.frontCam) { ss.frontCam = false; ctx.view.camera = null; }
  if (s.frame && !s.screen && s.arcReq && !s.arcadePlan && ctx.self.place === "main" && !ss.arcBack) { ss.arcBack = true; s.arcadePlan = true; } // a pick the Arcade never heard (a reconnect lands in main): back to it (Savi 2026-11-23, player test)
  if (s.frame && s.arcadePlan && ctx.self.place !== "arcade") { s.arcadePlan = false; ctx.cross(ctx.self, "arcade"); return; }
  if (s.arcadePlan && s.frame && ctx.self.place === "arcade") s.arcadePlan = false; // only once a mech stands in the run: a mid-run HANGAR keeps it set (Savi 12-02: "the ship returns to menu")
  if (s.frame && s.arenaPlan && ctx.self.place !== "arena") { s.arenaGo = s.arenaPlan; s.arenaPlan = null; ctx.cross(ctx.self, "arena"); return; }
  if (s.arenaGo && ctx.self.place === "arena") { // landed in THE PIT with a plan: the war table opens on that mode
    const g = s.arenaGo; s.arenaGo = null;
    if (g === 'vs' || g === 'spar') s.warAsk={op:'pitRound',mode:g,n:(s.warAsk?.n??0)+1};
    if (g === "custom" || g === "survival") { s.warAsk = { op: "mode", m: g, n: (s.warAsk?.n ?? 0) + 1 }; s.warOpen = true; }
  }
  if (!s.screen && !s.arenaPlan && !s.arenaGo && !s.arcadePlan) ctx.sleep(0.5);
}

// THE STAND (creator 2026-11-19): the picked mech's own 3D body on a brass pedestal in the rec deck meadow, slowly
// circled by the camera; its pilot, tiny, on the grass in front. this machine's alone: nothing saved, gone on leaving
const STAND_R = [5.2, 8, 12]; // stand camera distances, my picks; ships stand twice as far (the island bubble filled the view)
function bayClear(ctx, ss) { if (!ss.bayIds) return; for (const id of ss.bayIds) if (getObjectSafe(ctx, id)) ctx.destroy(id); ss.bayIds = null; }
// the gallery's hangar bay (creator 2026-11-19: "a mock-up 3D version of the hangar"): the card art's H-02 A BAY in 3D, built on this screen alone while the stand is up. sizes and colors my picks
function bayBuild(ctx, ss, P) {
  bayClear(ctx, ss); const ids = [], y0 = P.y - 1.6, W = 15, Ht = 16;
  const box = (x, y, z, w, h, d, mat, extra) => ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand", "bay"], feetPosition: { x: P.x + x, y: y0 + y, z: P.z + z }, primitive: { kind: "box", width: w, height: h, depth: d }, material: mat, ...extra }));
  const STEEL = { color: "#1e2a40", metalness: 0.55, roughness: 0.55 }, RIB = { color: "#2e3d58", metalness: 0.6, roughness: 0.45 }, YEL = { color: "#e0a82a", metalness: 0.3, roughness: 0.5 }, LAMP = { color: "#ffffff", emissive: "#fff4e0", emissiveIntensity: 3 };
  box(0, -0.2, 0, W * 2, 0.2, W * 2, { color: "#2a3242", metalness: 0.35, roughness: 0.28 }, { receiveShadow: true }); // poured deck, polished by tyres and boots
  box(0, Ht, 0, W * 2, 0.4, W * 2, STEEL); // roof
  box(0, 0, -W, W * 2, Ht, 0.4, STEEL); box(0, 0, W, W * 2, Ht, 0.4, STEEL); box(-W, 0, 0, 0.4, Ht, W * 2, STEEL); box(W, 0, 0, 0.4, Ht, W * 2, STEEL);
  for (let i = -2; i <= 2; i++) { const t = i * 6; box(t, 0, -W + 0.6, 0.9, Ht, 0.9, RIB); box(t, 0, W - 0.6, 0.9, Ht, 0.9, RIB); box(-W + 0.6, 0, t, 0.9, Ht, 0.9, RIB); box(W - 0.6, 0, t, 0.9, Ht, 0.9, RIB); } // wall columns every 6 m
  for (const gy of [5.4, 11]) { box(0, gy, -W + 0.7, W * 2, 0.5, 0.6, RIB); box(0, gy, W - 0.7, W * 2, 0.5, 0.6, RIB); box(-W + 0.7, gy, 0, 0.6, 0.5, W * 2, RIB); box(W - 0.7, gy, 0, 0.6, 0.5, W * 2, RIB); } // ring girders
  for (const cy of [6, 11.6]) { // two catwalk rings around the bay, hazard edge and rail
    const run = (x, z, w, d, ex, ez) => { box(x, cy, z, w, 0.18, d, { color: "#39404e", metalness: 0.6, roughness: 0.5 }); box(x + ex, cy + 0.18, z + ez, ex ? 0.12 : w, 0.03, ez ? 0.12 : d, YEL); box(x + ex, cy + 1.05, z + ez, ex ? 0.06 : w, 0.06, ez ? 0.06 : d, YEL); box(x + ex, cy + 0.55, z + ez, ex ? 0.04 : w, 0.04, ez ? 0.04 : d, YEL); };
    run(0, -W + 1.8, W * 2 - 0.8, 2, 0, 1); run(0, W - 1.8, W * 2 - 0.8, 2, 0, -1); run(-W + 1.8, 0, 2, W * 2 - 4.4, 1, 0); run(W - 1.8, 0, 2, W * 2 - 4.4, -1, 0);
    for (let i = -6; i <= 6; i += 2) { box(i * 2, cy + 0.18, -W + 2.8, 0.05, 0.9, 0.05, YEL); box(i * 2, cy + 0.18, W - 2.8, 0.05, 0.9, 0.05, YEL); } }
  box(-10, 0, -W + 3.6, 1.2, 6, 0.1, YEL); box(10, 0, W - 3.6, 1.2, 6, 0.1, YEL); // ladders' faces up to the first catwalk
  box(0, 13.4, 0, W * 2 - 1.6, 0.7, 0.9, YEL); box(0, 13.4, -4, W * 2 - 1.6, 0.7, 0.9, YEL); box(3, 12.7, -2, 1.6, 0.7, 4.6, { color: "#c8901e", metalness: 0.4, roughness: 0.5 }); box(3, 8.6, -2, 0.06, 4.1, 0.06, { color: "#202024", metalness: 0.8, roughness: 0.3 }); box(3, 8.2, -2, 0.5, 0.4, 0.3, YEL); // gantry crane, its hook hanging
  for (const lx of [-9, -3, 3, 9]) for (const lz of [-8, 0, 8]) box(lx, Ht - 0.12, lz, 2.4, 0.1, 0.5, LAMP); // ceiling light panels
  for (const [lx, lz] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [0, -11], [0, 11]]) ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand", "bay"], feetPosition: { x: P.x + lx, y: y0 + 13, z: P.z + lz }, light: { kind: "point", color: "#dfe8ff", intensity: 5, distance: 22 } }));
  ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand", "bay"], feetPosition: { x: P.x, y: y0 + 13, z: P.z + 3 }, light: { kind: "spot", color: "#fff0d8", intensity: 9, distance: 22, angle: 26, penumbra: 0.5, aim: { x: P.x, y: P.y, z: P.z } } }));
  for (const sx of [-1, 1]) { box(sx * 4.2, 0.005, 0, 0.18, 0.01, W * 2 - 2, YEL); } box(0, 0.005, 4.6, 8.6, 0.01, 0.18, YEL); // yellow floor lines boxing the bay
  for (let k = 0; k < 7; k++) box(-2.8 + k * 0.9, 0.006, W - 3, 0.45, 0.01, 0.9, YEL); // hazard chevrons at the bay door
  box(0, 0, W - 0.3, 12, 10, 0.2, { color: "#344462", metalness: 0.5, roughness: 0.5 }); for (let k = 0; k < 9; k++) box(0, 0.6 + k * 1.1, W - 0.42, 11.6, 0.08, 0.05, RIB); // the big bay door, its slats
  const CRATE = { color: "#353b48", metalness: 0.4, roughness: 0.6 };
  for (const [cx, cz, n] of [[-11, -9, 2], [-9.4, -9, 1], [-11, -7.4, 1], [11, -6, 2], [11, -4.4, 1], [-11, 6, 1], [9.4, 9, 2], [11, 9, 1]]) for (let j = 0; j < n; j++) { box(cx, j * 1.5, cz, 1.5, 1.5, 1.5, CRATE); box(cx, j * 1.5 + 0.7, cz + 0.76, 1.52, 0.1, 0.02, YEL); } // stacked cargo crates, a yellow band each
  box(-6, 0, -5, 1.8, 0.9, 0.8, { color: "#4a5262", metalness: 0.6, roughness: 0.4 }); box(-6, 0.9, -5, 1.6, 0.06, 0.7, { color: "#b02a2a", metalness: 0.3, roughness: 0.6 }); // a tool cart left by the pedestal
  const banner = (x, z, yaw, html) => ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand", "bay"], feetPosition: { x: P.x + x, y: y0 + 1.5, z: P.z + z }, rotation: yaw, primitive: { kind: "box", width: 4.6, height: 9, depth: 0.05 }, material: { color: "#1f2c4e", roughness: 0.9 }, ui: html }));
  banner(-7, -W + 0.3, 180, `<div face="front" style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#9aa6c4;font-family:sans-serif;font-weight:700;text-align:center"><div style="font-size:1300px;line-height:1">H-02</div><div style="font-size:520px;line-height:1.1;margin-top:300px">EARTH<br>DEFENSE<br>FORCE</div></div>`);
  banner(7, -W + 0.3, 180, `<div face="front" style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#9aa6c4;font-family:sans-serif;font-weight:700"><div style="font-size:3000px;line-height:1">A</div><div style="font-size:1100px;line-height:1">BAY</div></div>`);
  ss.bayIds = ids;
}
function standClear(ctx, ss) { if (!ss.standIds) return; for (const id of ss.standIds) if (getObjectSafe(ctx, id)) ctx.destroy(id); ss.standIds = null; ss.standKey = null; ss.standBody=null; ss.wardQ=null; ss.wardLive=null; ss.filmFrame=null; ss.previewBody=null; ss.spinKey=null; if (ss.standHid) { const h = new Set(ss.standHid); ctx.self.hidden = (ctx.self.hidden ?? []).filter((id) => !h.has(id)); ss.standHid = null; } }
function stand(ctx, s, ss, now) {
  const D = FRONT.recDeckAt?.[ctx.self.place] ?? FRONT.recDeck, it = galleryItems()[s.galSel ?? 0];
  if (!it?.frame && !it?.ship) { s.galStand = false; return; }
  const P = ss.standAt4 ?? (ss.standAt4 = { x: D.x, y: D.y - 300, z: D.z }), key = it.ship ? `ship:${it.ship}` : `${it.frame}:${it.mode}`; // the stand's own hangar bay, far below the deck (creator 2026-11-19)
  if(low(ctx)){
    bayClear(ctx,ss);
    if(ss.standIds && (!ss.standKey?.startsWith('plate:') || ss.spinPick!==key || !getObjectSafe(ctx,ss.standBody)))standClear(ctx,ss);
    ss.spinPick=key;
    turnStand(ctx,s,ss,it,P,now);
    if(it.ship==='island'){
      if(now>=(ss.wardAt??0))wardFlash(ctx,ss,P,0,now);
      wardTick(ctx,ss,P,0,now);
    }
    return;
  }
  if (!ss.bayIds || !getObjectSafe(ctx, ss.bayIds[0])) bayBuild(ctx, ss, P);
  if (ss.standIds && !getObjectSafe(ctx, ss.standIds[0])) ss.standKey = null; // a reload dropped the stand: build it again
  if (ss.standKey !== key) {
    standClear(ctx, ss); ss.standKey = key; const pil = pilotOf(it), ids = [];
    ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y - 1.6, z: P.z }, primitive: { kind: "cylinder", radiusTop: 1.7, radiusBottom: 1.9, height: 1.9, radialSegments: 32 }, material: { color: "#b08a3a", metalness: 0.8, roughness: 0.35 } }));
    ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y + 0.3, z: P.z }, primitive: { kind: "cylinder", radiusTop: 1.55, radiusBottom: 1.55, height: 0.04, radialSegments: 32 }, material: { color: "#20242c", metalness: 0.5, roughness: 0.5 } }));
    if (it.ship) { ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y + (it.ship === "island" ? 0.9 : -0.6), z: P.z }, rotation: 180, material: {kind:"scripted",script:"scripts/ship-ink.js",side:"double"}, primitive: { kind: "scripted", script: "scripts/arcadia-ship.js", params: { ship: it.ship } } }));
      if (it.ship === "island") ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y + 0.6, z: P.z }, primitive: { kind: "sphere", radius: 2.1, widthSegments: 32, heightSegments: 16 }, material: { color: "#b890ff", emissive: "#5a2aa0", emissiveIntensity: 0.4, transparent: true, opacity: 0.18, roughness: 0.1 } }));
      if (it.ship === "islandship") for (const [k, o] of [[1, 0.1], [1.06, 0.05]]) ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y + 0.1 - (k - 1), z: P.z }, scale: { x: 1.05 * k, y: 1.05 * k, z: 2.3 * k }, primitive: { kind: "sphere", radius: 1, widthSegments: 40, heightSegments: 20 }, material: { color: "#e6d8ff", emissive: "#a070ff", emissiveIntensity: 0.55, transparent: true, opacity: o, roughness: 0.05, metalness: 0.2 } })); } // medium wears a violet Hutchison-generator scalar field hugging the hull (creator 2026-11-23, replaced the distortion field)
    else ids.push(ss.standBody = ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y + 0.34, z: P.z }, rotation: 180, primitive: { kind: "scripted", script: "scripts/mech-body.js", params: { frame: it.frame, mode: it.mode, jets: false, open: it.frame === "mimi" ? 1 : 0, foldRight: it.frame === "mimi", remap: null } } }));
    if (pil?.crew) pil.crew.forEach((fig, i) => ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x - 0.8 + i * 0.4, y: P.y + 0.34, z: P.z + 1.05 + Math.abs(i - 2) * -0.08 }, rotation: 170 + (i - 2) * 6, scale: 0.4, primitive: { kind: "scripted", script: "scripts/pilot-figure.js", params: { pilot: fig } } }))); // a team lines up in a row (EMP V's five)
    else if (pil) ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x + 0.75, y: P.y + 0.34, z: P.z + 0.95 }, rotation: 160, scale: pil.figure === "birdman" ? 0.8 : 0.4, primitive: { kind: "scripted", script: "scripts/pilot-figure.js", params: { pilot: pil.figure } } }));
    ids.push(ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], feetPosition: { x: P.x, y: P.y + 4.5, z: P.z + 1 }, light: { kind: "point", color: "#ffe6c0", intensity: 3, distance: 10 } }));
    ss.standIds = ids;
    if (!ss.standHid) { ss.standHid = ctx.query({ center: P, radius: 7.5, select: "ids" }).filter((id) => !String(id).startsWith("player") && !ids.includes(id) && String(id).startsWith("rec_deck/") && !/meadow|rise|floor|hull|Dome|Band|Rib|sky|Wash|Light|Fill|path|spine|bloom/i.test(String(id))); ctx.self.hidden = [...(ctx.self.hidden ?? []), ...ss.standHid]; } // the meadow's bushes and flowers step aside for the pedestal, on this screen alone
  }
  if (it.frame === "beetle") {
    const up = now < (ss.chimePreview ?? 0);
    if (ss.previewBody !== ss.standBody || ss.previewUp !== up) {
      ss.previewBody = ss.standBody; ss.previewUp = up;
      for (const id of [ss.standBody,ss.standIds?.[3]]) {
        const obj = id && getObjectSafe(ctx,id), prim = obj?.primitive;
        if (prim?.kind === "scripted" && !!prim.params?.chimes !== up) obj.primitive = {...prim,params:{...prim.params,chimes:up}};
      }
    }
  }
  { const sig = s.galAnim && !it.ship ? `${key}|${it.name}` : ""; const body = ss.standBody && getObjectSafe(ctx, ss.standBody); // ANIMATE: the attack loops in third person
    if (body && (sig !== ss.animSig || ss.animBody !== ss.standBody)) { ss.animSig = sig; ss.animBody = ss.standBody; const n = String(it.name ?? "");
      const clip = !sig ? null : /KICK/.test(n) ? MCLIPS.KICK : /SWING|STRIKE|MELEE|HORN|CLAW|JAB|SLASH/.test(n) ? MCLIPS.SWING : MCLIPS.RECOIL;
      body.anim.act = clip ? { clip: { ...clip, duration: clip === MCLIPS.RECOIL ? 0.3 : 0.9 }, loop: "loop", blend: "additive", weight: 1 } : null;
      body.anim.loco = sig && /FLY|JET|TIGER|HAWK/.test(n) ? { clip: MCLIPS.FLY, loop: "loop", weight: 1 } : null; }
    if (sig && body && /HELD|AIMED|FIRING|SPINNING|DRILL|ARCS|STOLEN|WITH BEETLE/.test(String(it.name)) && now >= (ss.animFx ?? 0)) { ss.animFx = now + 300; const yaw = 0; ctx.emit("fx", { position: { x: P.x, y: P.y + 2.2, z: P.z + 1.4 }, script: "fx\npop flash burst=1 life=.12 size=.9 col=hdr(4,3,1.2) a=1>0 sz=$size r=sprite(soft-disc,add)" }, { audience: { player: ctx.self.id } }); } }
  if (ss.standKey !== ss.spinKey) { ss.spinKey = ss.standKey; ss.standHeld = false; ss.standA = null; } // a new mech starts spinning again
  const auto = (ss.standA ?? 0) + Math.min(0.1, (now - (ss.standT ?? now)) / 1000) * 0.3; ss.standT = now;
  const a = ss.standHeld ? (ss.standA ?? 0) + ((ss.standYaw ?? 0) - (ss.standA ?? 0)) * 0.25 : auto; ss.standR = (ss.standR ?? 5.2) + (STAND_R[ss.standZ ?? 0] * (it.ship ? 2 : 1) - (ss.standR ?? 5.2)) * 0.15; const R = ss.standR; ss.standA = a; // auto: about 21 s a lap, my pick; held: eases to the stick's angle
  ctx.view.camera = { eye: { x: P.x + Math.sin(a) * R, y: P.y + 2.1 + (R - 5.2) * 0.3, z: P.z + Math.cos(a) * R }, aim: { x: P.x, y: P.y + 1.3, z: P.z }, fov: 50 }; ss.frontCam = true;
  if (it.ship === "island" && now >= (ss.wardAt ?? 0)) wardFlash(ctx, ss, P, a, now); // the Enochian-Meissner-Casimir Shield answers a hit
  if (it.ship === "island") wardTick(ctx, ss, P, a, now); else ss.wardQ = null;
}
// Enochian ward lines (creator 2026-11-23: "lines talking about protection, kindness and abundance"): Dee's angelic words, glossed from Laycock's dictionary.
// every few seconds a shot strikes the easy Arcadia's bubble on the stand and the struck spot flashes one line. cadence and look are my picks
const WARDS = [ // 18 lines, 2–6 flash at once (creator 2026-11-23). Checked 11-23 against Laycock's Complete Enochian Dictionary, Norton's dictionary and the Neuronomicon keys. Dee's keys hold no plain word for "heal": MALPIRGI, BLIORS GOHED and TORZU stand in for it
  ["MICAOLZ BRANSG", "a mighty guard"], ["BLIORB OD RIT", "comfort and mercy"], ["AVAVAGO AZIAGIER", "thunders of increase, the harvest"],
  ["MALPIRGI", "the fires of life"], ["BLIORS GOHED", "everlasting comfort"], ["TORZU", "arise"],
  ["OLPRT", "light"], ["LUCIFTIAS", "brightness"], ["VAOAN", "truth"],
  ["MOZ", "joy"], ["LONSHI", "power"], ["BUSD IAIDA", "glory of the highest"],
  ["PIAMOL", "righteousness"], ["OL SONF VORSAG", "I reign over you"], ["ZACAR OD ZAMRAN", "move, and show yourselves"],
  ["PIR", "the holy ones"], ["MADRIAX", "o you heavens"], ["HOATH IAIDA", "true worshipper of the highest"],
  // 12 more for the debris pings (creator: "if there are more that would also be appropriate")
  ["ZORGE", "be friendly unto me"], ["BALT", "justice"], ["GONO", "faith"],
  ["IALPRG", "the burning flame"], ["PAID", "always"], ["IADNAH", "knowledge"],
  ["ANANAEL", "secret wisdom"], ["MOMAO", "crowns"], ["CAOSG", "the earth"],
  ["CALZ", "the firmament"], ["ZIRDO", "I am"], ["LUCIFTIAN", "ornaments of brightness"]];
const WARD_HIT = `fx
pop ring burst=1 life=.5 size=1.1 col=hdr(2.2,1.2,3.4) a=1>0 sz=$size*(.2>1.4) r=sprite(soft-disc,add)
pop sparks burst=26 life=.4..0.8 v=sdir()*(1.5..3) size=.03..0.06 acc=drag(2.5) col=hdr(2.6,1.8,4) a=1>0 sz=$size r=sprite(ember,add,velocity,.02)
pop glow burst=1 life=.45 r=light(<.7,.45,1>,(1>0)*18,6)`;
function wardFlash(ctx, ss, P, a, now) {
  ss.wardAt = now + 3800 + ctx.random() * 1800; const n = 2 + Math.floor(ctx.random() * 5), pool = WARDS.slice(0, 18).map((_, k) => k); // volleys: the 18 big lines; pings: the rest // 2–6 hits in a volley, my cadence
  ss.wardQ = [];
  const ct = (ctx.random() - 0.5) * 1.6, cr = (ctx.random() - 0.3) * 0.9; // one knot per volley
  for (let k = 0; k < n; k++) { const pick = pool.splice(Math.floor(ctx.random() * pool.length), 1)[0]; const sp = (k / n) * 6.283 + ctx.random() * 0.6;
    ss.wardQ.push({ at: now + k * (90 + ctx.random() * 110), w: pick, tilt: ct + Math.cos(sp) * 0.14, rise: cr + Math.sin(sp) * 0.12, knot: { t: ct, r: cr, sp } }); }
}
function wardPoint(P, ang, rise) { return { x: P.x + Math.sin(ang) * 2.2 * Math.cos(rise), y: P.y + 2.7 + 2.2 * Math.sin(rise), z: P.z + Math.cos(ang) * 2.2 * Math.cos(rise) }; }
function wardDebris(ctx, ss, P, a, now) { // a rock flies in, strikes the bubble, one line lights where it struck
  ss.debrisAt = now + 900 + ctx.random() * 1300; // my pick: about one ping a second between volleys
  const live = (ss.wardLive ?? []).filter((l) => l.until > now).map((l) => l.pt).concat((ss.wardQ ?? []).filter((q) => q.knot).map((q) => wardPoint(P, a + q.knot.t, q.knot.r)));
  let hit; for (let k = 0; k < 16; k++) { hit = wardPoint(P, a + (ctx.random() - 0.5) * 2.4, (ctx.random() - 0.3) * 1.3); if (!live.some((p) => Math.hypot(p.x - hit.x, p.y - hit.y, p.z - hit.z) < 1.6)) break; } // clear bubble
  const out = { x: hit.x + (hit.x - P.x) * 1.6, y: hit.y + 1.2 + ctx.random() * 1.5, z: hit.z + (hit.z - P.z) * 1.6 };
  const r = 0.05 + ctx.random() * 0.07;
  const id = ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], lifetime: 0.6, feetPosition: out, primitive: { kind: "dodecahedron", radius: r }, material: { color: "oklch(0.42 0.04 40)", roughness: 1 }, rotation: { yaw: ctx.random() * 360, pitch: ctx.random() * 90 } });
  animate(ctx, id, { "feetPosition.x": hit.x, "feetPosition.y": hit.y, "feetPosition.z": hit.z }, { duration: 0.5, easing: "easeInQuad" });
  ss.wardQ ??= []; const busy = new Set([...ss.wardQ.map((q) => q.w), ...(ss.wardLive ?? []).filter((l) => l.until > now).map((l) => l.w)]); let w; do w = 18 + Math.floor(ctx.random() * (WARDS.length - 18)); while (busy.has(w) && busy.size < WARDS.length - 18);
  ss.wardQ.push({ at: now + 500, w, pt: hit });
}
function wardTick(ctx, ss, P, a, now) {
  if (now >= (ss.debrisAt ?? 0)) wardDebris(ctx, ss, P, a, now);
  if (!ss.wardQ?.length) return;
  ss.wardQ.sort((x, y) => x.at - y.at);
  while (ss.wardQ.length && ss.wardQ[0].at <= now) { const q = ss.wardQ.shift(), [line, gloss] = WARDS[q.w];
    let at = q.pt ?? wardPoint(P, a + q.tilt, q.rise);
    ss.wardLive = (ss.wardLive ?? []).filter((l) => l.until > now);
    const near = (pt) => ss.wardLive.some((l) => Math.hypot(l.pt.x - pt.x, l.pt.y - pt.y, l.pt.z - pt.z) < 1.5);
    if (!q.knot) for (let k = 0; k < 24 && near(at); k++) at = wardPoint(P, a + (ctx.random() - 0.5) * 2.6, (ctx.random() - 0.35) * 1.4); // a free patch of bubble
    ss.wardLive.push({ pt: at, until: now + 2500, w: q.w });
    const id = ctx.spawn({ audience: "local", scope: "session", tags: ["stand"], lifetime: 2.5, feetPosition: at, scale: 0.5,
      vector: `<svg viewBox='0 0 300 70' width='2.2m' billboard='full'><text x='150' y='36' text-anchor='middle' font-family='serif' font-size='30' letter-spacing='6' fill='#f2e6ff' filter='drop-shadow(0 0 6 #a070ff)'>${line}</text><text x='150' y='60' text-anchor='middle' font-family='serif' font-size='13' letter-spacing='3' fill='#c8b0ff' filter='drop-shadow(0 0 4 #6a3ad0)'>(${gloss.toUpperCase()})</text></svg>` });
    animate(ctx, id, { scale: [0.5, 1.05, 1, 1, 0.01] }, { duration: 2.4, easing: "easeOutCubic" });
    if (q.knot) { const to = wardPoint(P, a + q.knot.t + Math.cos(q.knot.sp) * 0.5, q.knot.r + Math.sin(q.knot.sp) * 0.34); // bonded, then fanned out evenly on the bubble to read
      animate(ctx, id, { "feetPosition.x": to.x, "feetPosition.y": to.y, "feetPosition.z": to.z }, { duration: 1.4, easing: "easeOutCubic" }); }
    ctx.emit("fx", { position: at, script: WARD_HIT }, { audience: { player: ctx.self.id } });
    ctx.emit("playSound", { clip: "/cdn/moodboard-scifi-neon/sfx-shield-glyph-chime.mp3", position: at, volume: 0.3, pitch: 0.85 + ctx.random() * 0.3 }, { audience: { player: ctx.self.id } });
  }
}
function getObjectSafe(ctx, id) { try { return ctx.getObject(id); } catch { return null; } }
// the meadow rolls (its rises are shapes, not terrain): read the grass under a spot so nothing sinks into a hill
function groundAt(ctx, x, z, base) { const h = raycast(ctx, { x, y: base + 6, z }, { x: 0, y: -1, z: 0 }, { distance: 8, hits: "both", bodies: "all", excludeTags: ["stand"] }); return h ? h.position.y : base + 0.15; }
// the highest grass under the pedestal's rim, so the drum stands proud of the slope all the way round
function ringTop(ctx, x, z, base) { let top = groundAt(ctx, x, z, base);
  for (const r of ctx.query({ center: { x, y: base, z }, radius: 30, select: "ids" })) { if (!/rise/.test(String(r))) continue; const b = ctx.getObject(r)?.bounds; // the rises draw but have no body a ray meets: take their crest where they reach the rim
    if (b && x + 2 > b.min.x && x - 2 < b.max.x && z + 2 > b.min.z && z - 2 < b.max.z) top = Math.max(top, b.max.y); } for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; top = Math.max(top, groundAt(ctx, x + Math.cos(a) * 1.9, z + Math.sin(a) * 1.9, base)); } return top; }
function arcFriend(ctx,story) {
  const F=ctx.world.state.arcLanding;
  return F && F.story===story && F.id!==ctx.self.id ? {id:F.id,name:F.name,story,cmd:F.cmd,diff:F.diff,label:F.label} : null;
}

// ---- STORY MODE TRAINING (creator 2026-11-27): pilot points into armor, generator or drills, SRW J / 30 style
function trainPick(ctx, s, k) {
  if (k === "done") { s.musicList=false; s.storyTrain = null; if (ctx.self.place === "arcade" && ctx.place.state.arc?.phase === "hangar" && s.frame) s.hgLaunch = ctx.now(); return; } // aboard: CONTINUE TO LAUNCH plays the catapult (creator 2026-11-29)
  if (k === "tab:mech" || k === "tab:pilot") { s.storyTab = k.slice(4); return; }
  if (k === "capital") { s.musicList=false; s.capReq = true; s.storyTrain = null; return; } // CAPITAL SHIP: the arcade sim rebuilds the next fight as the capital ship (creator 2026-11-27)
  const ST = AR.story, T = ST?.train?.[k]; if (!T || (T.frame && T.frame !== s.frame)) return;
  const lv = { ...(s.storyLv ?? {}) }; lv[k] = lv[k] ?? 0; const cost = Math.round(T.cost * (1 + (T.skill ? 0 : (T.pay === "res" ? (ST.mechGrowth ?? ST.costGrowth ?? 0) : (ST.costGrowth ?? 0))) * lv[k]));
  if (lv[k] >= (T.skill ? 1 : T.pay === "res" ? (ST.mechMaxLv ?? (ST.maxLv ?? 10)) : (ST.maxLv ?? 10))) return;
  if (T.pay === "res") { const P = ctx.place?.state?.arcRes; if (!P || P.n < cost) return; ctx.place.state.arcRes = { ...P, n: P.n - cost, spent: (P.spent ?? 0) + cost }; } // MECH parts: the repair money (creator 2026-11-28)
  else { if ((s.storyPP ?? 0) < cost) return; s.storyPP -= cost; } // PILOT: PP
  const hadCustom = tuned(lv);
  lv[k]++; s.storyLv = lv;
  if (!hadCustom && tuned(lv) && ctx.place.state.arcStory) ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-pickup-power-chime.mp3", volume: 0.65 }, { audience: { player: ctx.self.id } });
  const mul = { ...(s.storyMul ?? {}) }; mul[k] = Math.round((1 + T.step * lv[k]) * 1000) / 1000; s.storyMul = mul;
  if (k === "hp" && typeof s.maxHp === "number") { const nm = Math.round(s.maxHp / (1 + T.step * (lv[k] - 1)) * mul.hp); s.hp = (s.hp ?? 0) + (nm - s.maxHp); s.maxHp = nm; }
  if (k === "en" && typeof s.maxEn === "number") { const nm = Math.round(s.maxEn / (1 + T.step * (lv[k] - 1)) * mul.en); s.en = (s.en ?? 0) + (nm - s.maxEn); s.maxEn = nm; }
}

// ---- THE ARCADIA HANGAR MENU (creator 2026-11-29: "this cock eyed sort of view with the 3d model of the mech on the left and a zoom in of their character card on the right ... a little button on the bottom right saying Continue to Launch. Then it animates the machine 3d model getting launched out of the craft")
// this machine's alone: your mech on a pedestal under a work light, a tilted camera; CONTINUE runs it down the catapult and out the bay window, then hgGo asks the sim to launch. numbers my picks
const HGM = { x: 0, z: -22, sc: 4.2, rail: -58, out: -460, roll: 9, lip: -102, end: -170 }; // lip: the bay's end wall; end: the launch shaft's far end (places/arcade/sim.js hangarStage)
const L0 = (ctx, spec) => ctx.spawn({ audience: "local", scope: "session", tags: ["hgview"], ...spec });
function hgClear(ctx, ss) { ss.hgYaw0 = null; if (ss.hgIds) for (const id of ss.hgIds) if (getObjectSafe(ctx, id)) ctx.destroy(id); ss.hgIds = null; ss.hgKey = null;
  if (ss.hgHid) { const h = new Set(ss.hgHid); ctx.self.hidden = (ctx.self.hidden ?? []).filter((id) => !h.has(id)); ss.hgHid = null; } ss.hgFx = false; ss.hgBoom = false; ss.hgDoors = null; ss.hgClamp = null; ss.hgTurnS = false; ss.hgOpenS = false; }
const yawPitch = (e, a) => { const dx = a.x - e.x, dy = a.y - e.y, dz = a.z - e.z; return { yaw: Math.atan2(-dx, -dz) * 57.2958, pitch: Math.atan2(dy, Math.hypot(dx, dz)) * 57.2958 }; };
function hangarView(ctx, s, ss, now) {
  const run = ctx.self.place === "arcade" ? ctx.place.state.arc : null, inHangar = run?.phase === "hangar";
  if (!inHangar) { if (s.hgLaunch) s.hgLaunch = null; if (s.hgGo) s.hgGo = null; if (ss.hgIds) { hgClear(ctx, ss); if (ss.frontCam) { ss.frontCam = false; ctx.view.camera = null; } } return false; }
  if (!s.frame || (!s.storyTrain && !s.hgLaunch)) { if (ss.hgIds) { hgClear(ctx, ss); ss.frontCam = false; ctx.view.camera = null; } return false; }
  const film=low(ctx), key = `${s.frame}:${s.mode ?? 1}:${run.warpN ?? 0}:${film}`;
  if (ss.hgKey !== key || !ss.hgIds || !getObjectSafe(ctx, ss.hgIds[0])) {
    hgClear(ctx, ss);
    const L = (spec) => ctx.spawn({ audience: "local", scope: "session", tags: ["hgview"], ...spec });
    const mech = L({ feetPosition: { x: HGM.x, y: 0.6, z: HGM.z }, rotation: 200, scale: HGM.sc * (s.frame === "gato" ? ({ 1: 0.55, 2: 1.45, 3: 1.33 }[s.mode ?? 1] ?? 1) : 1), ...(film?{sprite:launchCard(s)}:{primitive: { kind: "scripted", script: "scripts/mech-body.js", params: { frame: s.frame, mode: s.frame === "gate" || s.frame === "gato" ? s.mode ?? 1 : 1, jets: false, open: s.frame === "mimi" ? 1 : 0, foldRight: s.frame === "mimi", remap: null } }, castShadow:true}) });
    const ped = L({ feetPosition: { x: HGM.x, y: 0, z: HGM.z }, primitive: { kind: "cylinder", radiusTop: 4.4, radiusBottom: 4.9, height: 0.6, radialSegments: 40 }, material: { color: "#3a3f47", metalness: 0.75, roughness: 0.35 }, receiveShadow: true });
    const rim = L({ feetPosition: { x: HGM.x, y: 0.6, z: HGM.z }, primitive: { kind: "cylinder", radiusTop: 4.5, radiusBottom: 4.5, height: 0.04, radialSegments: 40 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 2.5 }, castShadow: false });
    const key1 = L({ feetPosition: { x: HGM.x + 8, y: 16, z: HGM.z + 10 }, light: { kind: "spot", color: "#fff0d8", intensity: 500, distance: 45, angle: 32, penumbra: 0.5, aim: { x: HGM.x, y: 4, z: HGM.z }, shadow: { enabled: true } } });
    const back = L({ feetPosition: { x: HGM.x - 9, y: 8, z: HGM.z - 9 }, light: { kind: "point", color: "#5ae0ff", intensity: 160, distance: 28 } });
    const rig = L({ feetPosition: { x: 7, y: 6.5, z: -5 }, rotation: { yaw: 0, pitch: 0, roll: 0 } });
    const shuttle = L({ feetPosition: { x: 0, y: 0, z: HGM.rail }, primitive: { kind: "box", width: 5, height: 0.6, depth: 7 }, material: { color: "#e8b13a", metalness: 0.6, roughness: 0.4 }, castShadow: true,
      children: [{ feetPosition: { x: 0, y: 0.6, z: -3.2 }, primitive: { kind: "box", width: 4, height: 1.4, depth: 0.6 }, material: { color: "#2a2d33", metalness: 0.8, roughness: 0.4 } }, // the tow bar the mech's feet lock behind
        { feetPosition: { x: 0, y: 0.62, z: 0 }, primitive: { kind: "box", width: 4.6, height: 0.04, depth: 6.4 }, material: { color: "#ff3a2a", emissive: "#ff2a10", emissiveIntensity: 1.6 }, castShadow: false }] }); // the rail shuttle (creator 2026-11-29: "a rail-launcher that was pulling the mech")
    ss.hgIds = [mech, ped, rim, key1, back, rig, shuttle]; ss.hgKey = key;
  }
  const [mechId, , , , , rigId] = ss.hgIds, mech = getObjectSafe(ctx, mechId), rig = getObjectSafe(ctx, rigId); if (!mech || !rig) return false;
  const t = now / 1000;
  if (!s.hgLaunch) { // the menu: your machine turning slowly on its pedestal, the camera leaning in, cock-eyed
    if(!film) mech.rotation = 200 + Math.sin(t * 0.25) * 35; // stationary on pedestal; the billboard is turned by selecting a cell
    const e = { x: 7 + Math.sin(t * 0.2) * 0.4, y: 6.5 + Math.sin(t * 0.31) * 0.2, z: -5 }, a = { x: 5.2, y: 5.4, z: HGM.z }, yp = yawPitch(e, a);
    if(film)faceLaunch(mech,s,200+Math.sin(t*.25)*35,e,HGM.z);
    rig.feetPosition = e; rig.rotation = { yaw: yp.yaw, pitch: yp.pitch, roll: HGM.roll + Math.sin(t * 0.17) * 0.8 };
    ctx.view.camera = { parent: rigId, eye: { x: 0, y: 0, z: 0 }, aim: "forward", fov: 56 }; ss.frontCam = true; return true;
  }
  // CONTINUE TO LAUNCH, the creator's order (2026-11-30): onto the pad backward, clamps lock the feet, the pad turns 180, the bay finishes opening, then the launcher shoves it out
  const T = { on: 1.2, lock: 1.7, turn: 3.0, open: 4.0, go: 6.2 }; // seconds, my picks
  const k = (now - s.hgLaunch) / 1000, sm = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, me = ctx.self.id, aud = { audience: { player: me } };
  const PADY = 0.66; // the shuttle's deck top
  if (ss.hgYaw0 == null) ss.hgYaw0 = 200 + Math.sin(((s.hgLaunch ?? now) / 1000) * 0.25) * 35; // where the turntable left it
  let z = HGM.z, y = 0.6, yaw = ss.hgYaw0, padYaw = 0;
  if (k < T.on) { const u = sm(k / T.on); z = HGM.z + (HGM.rail - HGM.z) * u; y = 0.6 + (PADY - 0.6) * u + Math.sin(u * Math.PI) * 1.2; yaw = ss.hgYaw0 + (180 - ss.hgYaw0) * u; } // lifted across and set down on the pad facing back into the bay
  else if (k < T.turn) { z = HGM.rail; y = PADY; const u = sm((k - T.lock) / (T.turn - T.lock)); yaw = 180 + 180 * u; padYaw = 180 * u; } // clamped, then the pad turns it round to face the shaft
  else if (k < T.open) { z = HGM.rail; y = PADY; yaw = 360; padYaw = 180; } // nose to the doors, waiting on the bay
  else { const u = k - T.open; z = HGM.rail - 95 * u * u; yaw = 360; padYaw = 180; y = PADY; } // shoved straight down the shaft and out of sight, no climb (creator 2026-11-30)
  z = Math.max(z, HGM.out);
  const padZ = k < T.open ? HGM.rail : Math.max(z, HGM.end);
  const sh = getObjectSafe(ctx, ss.hgIds[6]); if (sh) { sh.feetPosition = { x: 0, y: 0.05, z: padZ }; sh.rotation = padYaw; } // the tow bar starts behind its heels as it backs on, and stays at its heels after the turn
  if (!ss.hgClamp) { ss.hgClamp = [-1, 1].map((sd) => L0(ctx, { feetPosition: { x: sd * 1.5, y: 0, z: HGM.rail }, primitive: { kind: "box", width: 0.7, height: 1.1, depth: 2.4 }, material: { color: "#2a2d33", metalness: 0.85, roughness: 0.35 }, castShadow: true,
      children: [{ feetPosition: { x: 0, y: 1.1, z: 0 }, primitive: { kind: "box", width: 0.74, height: 0.12, depth: 2.44 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 1.8 }, castShadow: false }] })); ss.hgIds.push(...ss.hgClamp); }
  const cl = sm((k - T.on) / (T.lock - T.on)), r = padYaw * Math.PI / 180;
  ss.hgClamp.forEach((id, i) => { const c = getObjectSafe(ctx, id); if (!c) return; const sx = (i ? 1 : -1) * (2.6 - 1.1 * cl); // the jaws close in on the feet
    c.feetPosition = { x: sx * Math.cos(r), y: 0.05 + (PADY - 0.05) * (k < T.on ? 0 : 1) - 0.9 * (1 - cl), z: padZ - sx * Math.sin(r) }; c.rotation = padYaw; c.visible = k > T.on * 0.8 && k < T.open + 0.6; });
  if (k > T.on && !ss.hgBoom) { ss.hgBoom = true; ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-hydraulic-clamp-lock.mp3", position: { x: 0, y: 2, z: HGM.rail }, volume: 0.9 }, aud); ctx.emit("screenShake", { intensity: 0.15, duration: 0.25 }, aud); }
  if (k > T.lock && !ss.hgTurnS) { ss.hgTurnS = true; ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-turntable-motor-rotate.mp3", position: { x: 0, y: 2, z: HGM.rail }, volume: 0.8 }, aud); }
  if (k > 0.4 && !ss.hgDoors) { ss.hgDoors = ctx.query({ tags: ["hgdoor"] }).map((d) => ({ id: d.id, x: d.feetPosition.x, y: d.feetPosition.y, z: d.feetPosition.z, side: d.state?.side ?? 1 })); // the lip's blast doors, this screen's copy
    ss.hgHid = ss.hgDoors.map((d) => d.id); ctx.self.hidden = [...(ctx.self.hidden ?? []), ...ss.hgHid];
    for (const d of ss.hgDoors) { const o = getObjectSafe(ctx, d.id); d.lid = L0(ctx, { feetPosition: { x: d.x, y: d.y, z: d.z }, primitive: o?.primitive, material: o?.material }); ss.hgIds.push(d.lid); }
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blast-door-slide-open-heavy.mp3", position: { x: 0, y: 3, z: HGM.lip }, volume: 0.7 }, aud); }
  if (k > T.turn && !ss.hgOpenS) { ss.hgOpenS = true; ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blast-door-slide-open-heavy.mp3", position: { x: 0, y: 3, z: HGM.lip }, volume: 1, pitch: 0.85 }, aud);
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-launch-klaxon-alarm-short.mp3", position: { x: 0, y: 6, z: HGM.lip }, volume: 0.6 }, aud); }
  if (ss.hgDoors) { const e = 0.3 * sm((k - 0.4) / 0.8) + 0.7 * sm((k - T.turn) / (T.open - T.turn)); for (const d of ss.hgDoors) { const l = getObjectSafe(ctx, d.lid); if (l) l.feetPosition = { x: d.x + d.side * e * 8.2, y: d.y, z: d.z }; } } // cracks open while it boards, finishes once it faces out
  mech.feetPosition = { x: HGM.x, y, z }; mech.rotation = yaw;
  if (k > T.open && !ss.hgFx) { ss.hgFx = true;
    mech.fx = { script: "fx\npop jet rate=?mobile:30|70 on=disc(.25) life=.25..0.45 v=<0,0,1>*(8..14)+sdir()*1.5 size=.35..0.7 sz=$size*(1>.2) col=hdr(4,2.6,1.2)>hdr(1.2,.5,.2) a=.9>0 r=sprite(soft-disc,add)\npop smoke rate=?mobile:8|20 on=disc(.4) life=.8..1.4 v=<0,0,1>*(2..4)+sdir() size=.6..1.1 acc=drag(1.2) sz=$size*(.6>2.6) col=<.6,.58,.56> a=0>.3:.35>.7:.2>0 r=sprite(smoke-puff,alpha)" };
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", position: { x: 0, y: 2, z: HGM.rail }, volume: 1 }, aud);
    ctx.emit("screenShake", { intensity: 0.7, duration: 0.5 }, aud); ctx.emit("cameraPunch", { direction: { x: 0, y: 0, z: -1 }, intensity: 0.6 }, aud);
  }
  const eye = k < T.open ? { x: 16, y: 7, z: -38 } : { x: 5, y: 11, z: HGM.rail + 22 }; // beside the pad through the turn, then holds still behind the pad
  const aim = k < T.open ? { x: 0, y: y + 4, z } : { x: 0, y: PADY + 4, z: HGM.end }, yp = yawPitch(eye, aim); // no tracking once it fires: the camera stares down the shaft and the mech leaves frame (creator 2026-11-30)
  if(film)faceLaunch(mech,s,yaw,eye,z);
  rig.feetPosition = eye; rig.rotation = { yaw: yp.yaw, pitch: yp.pitch, roll: -HGM.roll };
  ctx.view.camera = { parent: rigId, eye: { x: 0, y: 0, z: 0 }, aim: "forward", fov: 62 }; ss.frontCam = true;
  if (k > T.go && !s.hgGo) s.hgGo = true; // the sim's hangarTick reads it and starts the next fight
  return true;
}

// the hangar's dialogs (creator 2026-12-09): TITLE asks LEAVE THE RUN?, PASSWORD shows the checkpoint's code, SAVE GAME picks a slot, OVERWRITE? then ARE YOU SURE?
function hgSysPick(ctx, s, d) {
  const k = d.hg, Q = s.hgSys, v = s.arcSave, st = !!v?.story, SK = st ? "storySlots" : "arcadeSlots", OK = st ? "slotOn" : "arcSlotOn";
  const tick = () => ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-ui-tick.mp3", volume: 0.4 }, { audience: { player: ctx.self.id } });
  tick(); s.hgMsg = null;
  if (k === "title") { s.hgSys = null; s.askQuit = { at: ctx.now(), sel: 0 }; return; }
  if (k === "pw") { s.hgSys = { view: "pw" }; return; }
  if (k === "slots") { s.hgSys = { view: "slots" }; return; }
  if (k === "close") { s.hgSys = null; return; }
  if (k === "no") { s.hgSys = { view: "slots" }; return; }
  const SL = [...(s[SK] ?? [])]; while (SL.length < 4) SL.push(null);
  if (k === "slot") { const i = Math.max(0, Math.min(3, d.i | 0)); if (!v?.code) return; s.hgSys = { view: SL[i] ? "ow" : "sure", i }; return; }
  if (k === "owYes" && Q?.view === "ow") { s.hgSys = { view: "sure", i: Q.i }; return; }
  if (k === "sureYes" && Q?.view === "sure" && v?.code) { const i = Q.i; SL[i] = { code: v.code, label: v.label, frame: v.frame ?? s.pwFrame ?? null, at: ctx.world.date }; s[SK] = SL; s[OK] = i; s.hgSys = { view: "slots" }; s.hgMsg = `saved to slot ${i + 1}`;
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-pickup-power-chime.mp3", volume: 0.6 }, { audience: { player: ctx.self.id } }); }
}
