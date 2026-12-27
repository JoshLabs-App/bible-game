import { ScenarioId } from '../types';
import { buildJosephEgyptScenario } from './scenarios/josephScenario';
import { buildAbramCanaanScenario, buildNoahArkScenario } from './scenarios/noahAndAbramScenarios';
import {
  BUILDING_SPECS,
  BuildingSpec,
  GeneratedScenarioData,
  genId,
  makeUnit,
  resetScenarioEntitySeq,
  SCENARIO_METAS,
} from './scenarios/specsAndMeta';

export { BUILDING_SPECS, genId, makeUnit, SCENARIO_METAS };
export type { BuildingSpec, GeneratedScenarioData };

export function buildScenarioWorld(id: ScenarioId): GeneratedScenarioData {
  resetScenarioEntitySeq();
  if (id === 'noah_ark') return buildNoahArkScenario();
  if (id === 'abram_canaan') return buildAbramCanaanScenario();
  return buildJosephEgyptScenario();
}
