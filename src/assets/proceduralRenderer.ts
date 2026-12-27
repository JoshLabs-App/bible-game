import { proceduralAnimalsAndUnitsMethods } from './procedural/animalsAndUnits';
import { proceduralCampBuildingMethods } from './procedural/campBuildings';
import { proceduralHumanAndAttireMethods } from './procedural/humanAndAttire';
import { proceduralMonumentsAndCitiesMethods } from './procedural/monumentsAndCities';
import { proceduralSinaiAndStelesMethods } from './procedural/sinaiAndSteles';
import { proceduralTilesAndNodesMethods } from './procedural/tilesAndNodes';

const proceduralRendererMethods = {
  ...proceduralTilesAndNodesMethods,
  ...proceduralCampBuildingMethods,
  ...proceduralAnimalsAndUnitsMethods,
  ...proceduralHumanAndAttireMethods,
  ...proceduralMonumentsAndCitiesMethods,
  ...proceduralSinaiAndStelesMethods,
};

type ProceduralRendererMethods = typeof proceduralRendererMethods;
export interface ProceduralRenderer extends ProceduralRendererMethods {}

export class ProceduralRenderer {
  public tileCanvases: Map<string, HTMLCanvasElement> = new Map();

  constructor() {
    this.bakeTiles();
  }
}

Object.assign(ProceduralRenderer.prototype, proceduralRendererMethods);

export { ProceduralRenderer as ProceduralAssetRenderer };
