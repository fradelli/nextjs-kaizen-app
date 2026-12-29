// A score belongs to a logical group, never to an individual path or side.
export const regions = {
  quadriceps: ["reto-femoral", "vasto-lateral", "vasto-medial"],
  glutes: ["gluteo-maximo"],
  hamstrings: ["biceps-femoral", "semitendinoso", "semimembranoso"],
  calves: ["soleo", "gastrocnemio-medial", "gastrocnemio-lateral"],
  chest: ["peitoral-clavicular", "peitoral-esternocostal"],
  triceps: ["triceps-longa", "triceps-lateral", "triceps-medial"],
  biceps: ["biceps-braquial"],
  elbowFlexors: ["braquial", "braquiorradial"],
  frontShoulders: ["deltoide-anterior"],
  sideShoulders: ["deltoide-lateral"],
  rearShoulders: ["deltoide-posterior"],
  lats: ["latissimo"],
  upperBack: ["trapezio-medio", "trapezio-inferior"],
  abs: ["reto-abdominal"],
  obliques: ["obliquo-externo"],
  adductors: ["adutores", "gracil"],
  serratus: ["serratil-anterior"],
} as const;
type Muscle = keyof typeof regions;
type Targets = { primary: readonly Muscle[]; secondary: readonly Muscle[] };
function targets(primary: Muscle[], secondary: Muscle[] = []): Targets {
  return { primary, secondary };
}
const squat = targets(["quadriceps", "glutes"]);
const push = targets(["chest"], ["triceps", "frontShoulders"]);
const press = targets(["frontShoulders"], ["triceps", "sideShoulders"]);
const pull = targets(["lats"], ["biceps", "elbowFlexors", "upperBack"]);
const row = targets(["lats", "upperBack"], ["rearShoulders", "biceps", "elbowFlexors"]);
const dip = targets(["triceps", "chest"], ["frontShoulders"]);
const bridge = targets(["glutes"], ["hamstrings"]);
const lunge = targets(["quadriceps", "glutes"], ["hamstrings"]);
const curl = targets(["biceps"], ["elbowFlexors"]);
const extension = targets(["quadriceps"]);

// Explicit prescription IDs only. Unresolved movements stay outside the estimate.
export const exerciseTargets = new Map<string, Targets>(
  Object.entries({
    jump_squat: squat,
    loaded_squat: squat,
    bodyweight_squat: squat,
    pistol_squat: squat,
    bulgarian_split_squat: lunge,
    walking_lunge: lunge,
    jump_lunge_one_leg: lunge,
    static_lunge: lunge,
    romanian_deadlift: targets(["hamstrings", "glutes"]),
    nordic_hamstring: targets(["hamstrings"]),
    standing_calf_raise: targets(["calves"]),
    seated_calf_raise: targets(["calves"]),
    pogo_jump: targets(["calves"]),
    hip_thrust: bridge,
    single_leg_glute_bridge: bridge,
    short_lever_copenhagen: targets(["adductors"], ["obliques"]),
    pull_up: pull,
    chin_up: pull,
    commando_pull_up: pull,
    australian_row: row,
    barbell_row: row,
    australian_chin_up_hold: row,
    parallel_bar_dip: dip,
    box_dip_chairs: targets(["triceps"], ["chest", "frontShoulders"]),
    push_up: push,
    decline_push_up: push,
    elevated_push_up: push,
    close_push_up: dip,
    pike_push_up: press,
    barbell_overhead_press: press,
    wall_handstand_push_up: press,
    negative_handstand_push_up: press,
    plate_lateral_raise: targets(["sideShoulders"]),
    side_plank: targets(["obliques"]),
    pallof_press: targets(["obliques"], ["abs"]),
    dead_bug: targets(["abs"], ["obliques"]),
    plank_shoulder_tap: targets(["abs", "obliques"], ["frontShoulders"]),
    scapular_pull_up: targets(["upperBack"], ["lats"]),
    scapular_push_up: targets(["serratus"]),
    hanging_leg_raise: targets(["abs"]),
    negative_dragon_flag: targets(["abs"]),
    laying_toe_touch: targets(["abs"]),
    supino_reto_com_barra: push,
    supino_reto_com_halteres: push,
    rosca_direta_com_barra_reta: curl,
    rosca_direta_com_barra_w: curl,
    cadeira_extensora_bilateral: extension,
    cadeira_extensora_unilateral: extension,
  }),
);
