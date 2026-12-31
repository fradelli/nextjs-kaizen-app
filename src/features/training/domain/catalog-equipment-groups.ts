/** The equipment filter shows these categories first, in this order, as Hevy does. */
export const equipmentGroups = [
  "freeWeights",
  "bars",
  "machines",
  "cables",
  "benches",
  "bodyweight",
  "bands",
  "cardio",
  "accessories",
] as const;
export type EquipmentGroup = (typeof equipmentGroups)[number];

/** Sections inside a category that would still be a long list. */
export const machineSections = [
  "legs",
  "glutes",
  "calves",
  "chest",
  "back",
  "shoulders",
  "arms",
  "core",
  "general",
] as const;
export type MachineSection = (typeof machineSections)[number];

const ids = (list: string) => list.trim().split(/\s+/);

const machines: Readonly<Record<MachineSection, readonly string[]>> = {
  legs: ids(`maquina_de_agachamento_hack maquina_hack_horizontal maquina_v_squat
    maquina_de_agachamento_pendular maquina_agachamento_articulada maquina_belt_squat
    maquina_squat_press maquina_afundo_split_squat leg_press maquina_leg_press_45
    maquina_leg_press_horizontal maquina_leg_press_vertical maquina_leg_press_articulada
    cadeira_extensora maquina_extensora_independente maquina_de_flexao_de_joelhos
    maquina_flexora_sentada maquina_flexora_deitada maquina_flexora_em_pe
    maquina_flexora_ajoelhada`),
  glutes: ids(`maquina_de_elevacao_pelvica maquina_de_gluteos_kickback maquina_abdutora
    maquina_abdutora_em_pe maquina_adutora maquina_multi_hip maquina_reverse_hyper`),
  calves: ids(`maquina_de_panturrilha_sentada maquina_de_panturrilha_em_pe
    maquina_de_panturrilha_horizontal maquina_de_panturrilha_donkey
    maquina_de_extensao_de_panturrilha maquina_de_panturrilha_rotativa`),
  chest: ids(`maquina_de_supino maquina_supino_horizontal maquina_supino_inclinado
    maquina_supino_declinado maquina_crucifixo_inclinado peck_deck`),
  back: ids(`maquina_de_remada_sentada maquina_remada maquina_remada_alta
    maquina_remada_articulada maquina_remada_baixa_articulada maquina_remada_horizontal
    estacao_de_remada_cavalinho maquina_pullover maquina_encolhimento_ombros
    maquina_encolhimento maquina_de_barra_fixa_assistida maquina_barras_paralelas_assistidas
    maquina_assistida`),
  shoulders: ids(`maquina_de_desenvolvimento_de_ombros maquina_elevacao_lateral
    maquina_elevacao_frontal maquina_crucifixo_inverso maquina_peck_deck_inversa`),
  arms: ids(`maquina_biceps maquina_biceps_independente maquina_biceps_scott
    maquina_triceps_extensora maquina_triceps_overhead maquina_mergulho_sentado
    maquina_mergulho_assistido`),
  core: ids(`maquina_abdominal_crunch maquina_abdominal_deslizante
    maquina_abdominal_dupla_flexao maquina_rotacao_tronco maquina_extensao_lombar
    cadeira_abdominal`),
  general: ids(`maquina_smith`),
};

const others: Readonly<Record<Exclude<EquipmentGroup, "machines">, readonly string[]>> = {
  freeWeights: ids(`halter kettlebell anilha medicine_ball slam_ball sandbag colete_com_peso
    caneleira_com_peso cinturao_para_carga_adicional correntes_treinamento`),
  bars: ids(`barra_para_anilhas barra_reta_olimpica barra_w barra_h barra_hexagonal
    safety_squat_bar suporte_landmine pegador_landmine rack rack_suporte_barra
    gaiola_de_agachamento prancha_supino`),
  cables: ids(`estacao_de_polia_com_torre_de_pesos maquina_de_polia polia_ajustavel polia_dupla
    polia_alta polia_baixa puxador_alto puxador_triangulo puxador_polia pegador_polia
    manopla_polia corda_polia barra_reta_polia barra_v_polia barra_w_polia barra_curta_polia
    tornozeleira_para_polia manguito_polia`),
  benches: ids(`banco banco_reto banco_ajustavel banco_inclinado banco_declinado banco_scott
    banco_hiperextensao banco_hiperextensao_45_graus banco_hiperextensao_horizontal banco_ghd
    banco_extensao_lombar banco_abdominal_declinado banco_nordic apoio_abdominal_curvo
    suporte_sissy_squat`),
  bodyweight: ids(`barra_fixa barra_baixa_ajustavel paralelas miniparalelas apoios_flexao
    argolas_de_ginastica fita_de_suspensao parede cadeira`),
  bands: ids(`faixa_elastica elastico_longo miniband ancoragem_elastico ponto_ancoragem_elastico`),
  cardio: ids(`esteira bicicleta_ergometrica simulador_de_escadas escada corda_de_pular
    corda_naval treno_de_resistencia corda_para_treno alca_treno arnes_treno obstaculo_baixo`),
  accessories: [],
};

const placed = new Map<string, Readonly<{ group: EquipmentGroup; section?: MachineSection }>>([
  ...Object.entries(others).flatMap(([group, items]) =>
    items.map((id) => [id, { group: group as EquipmentGroup }] as const),
  ),
  ...Object.entries(machines).flatMap(([section, items]) =>
    items.map((id) => [id, { group: "machines", section: section as MachineSection }] as const),
  ),
]);

/** Where the filter lists an equipment; one the lists do not name stays findable as accessory. */
export function equipmentPlace(id: string) {
  return placed.get(id) ?? { group: "accessories" as const };
}

/** The IDs the lists name, to compare with the catalog. */
export const placedEquipmentIds = [...placed.keys()];
