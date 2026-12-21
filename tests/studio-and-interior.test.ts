import { describe, expect, test } from 'vitest';
import { calculate, concepts, defaultSchedule, designSchema, geometry, sampleSite } from '@/lib/engine';
import {
  ARCHITECTURAL_STYLE_PRESETS,
  calculateConstructionBudget,
  calculateConstructionTimeline11,
  computePlotAndUsableMetrics,
  createDefaultRooms,
  createInitialStudioConfig,
  generateFilterAwareRedesign,
  generateSynchronizedFloorPlan,
  REDESIGN_VARIANT_LABELS,
  type StudioConfig,
} from '@/lib/studio-architect';
import {
  calculateInteriorCostEstimate,
  createRoomInteriorConfig,
  INTERIOR_STYLES,
  MATERIAL_SWATCHES,
  type RoomInteriorConfig,
} from '@/lib/interior-catalog';

describe('Building Studio & Interior Design Studio Engines', () => {
  test('computePlotAndUsableMetrics converts plot areas accurately and computes buildable area', () => {
    const cfg = createInitialStudioConfig(sampleSite, concepts[0]);
    const metrics = computePlotAndUsableMetrics(cfg, sampleSite);

    expect(metrics.plotSqFt).toBe(2000);
    expect(Math.round(metrics.plotSqYd)).toBe(222);
    expect(metrics.usableFootprintSqFt).toBeGreaterThan(0);
    expect(metrics.builtUpSqFt).toBeCloseTo(metrics.usableFootprintSqFt * cfg.floors.count, 1);

    const customCfg = {
      ...cfg,
      plot: {
        ...cfg.plot,
        width: 50,
        depth: 60,
        useCustomSetbacks: true,
        setbackFrontFt: 10,
        setbackRearFt: 6,
        setbackLeftFt: 4,
        setbackRightFt: 4,
      },
    };
    const customMetrics = computePlotAndUsableMetrics(customCfg, sampleSite);
    expect(customMetrics.plotSqFt).toBe(3000);
    expect(customMetrics.buildableW).toBe(42);
    expect(customMetrics.buildableD).toBe(44);
  });

  test('generateSynchronizedFloorPlan detects overflow capacity warnings cleanly', () => {
    const cfg = createInitialStudioConfig(sampleSite, concepts[0]);
    const okPlan = generateSynchronizedFloorPlan(cfg, 0, 32, 36);
    expect(okPlan.rooms2D.length).toBeGreaterThan(0);
    expect(okPlan.capacityWarning).toBeNull();

    // Tight footprint triggers clear architectural fit warning
    const tightPlan = generateSynchronizedFloorPlan(cfg, 0, 14, 14);
    expect(tightPlan.capacityWarning).toContain('exceeding usable floor plate');
  });

  test('calculateConstructionBudget has all 11 categories and syncs interior cost without double-counting', () => {
    const cfg = createInitialStudioConfig(sampleSite, concepts[0]);
    const baseline = calculateConstructionBudget(cfg, sampleSite, concepts[0]);

    expect(baseline.categories).toHaveLength(11);
    const pctSum = baseline.categories.reduce((acc, c) => acc + c.percentage, 0);
    expect(pctSum).toBeGreaterThan(99);
    expect(pctSum).toBeLessThan(101);

    // Selecting Premium tier + swimming pool should increase estimated total
    const upgradedCfg = {
      ...cfg,
      materials: { ...cfg.materials, quality: 'Premium' as const },
      outdoor: { ...cfg.outdoor, swimmingPool: true },
    };
    const upgraded = calculateConstructionBudget(upgradedCfg, sampleSite, concepts[0]);
    expect(upgraded.totalEstimatedBudgetInr).toBeGreaterThan(baseline.totalEstimatedBudgetInr);

    // Explicit interior cost replaces default interior allocation cleanly (no double-counting)
    const explicitInterior = 1400000;
    const synced = calculateConstructionBudget(cfg, sampleSite, concepts[0], explicitInterior);
    expect(synced.interiorCostInr).toBe(explicitInterior);
    const deltaInTotal = synced.totalEstimatedBudgetInr - baseline.totalEstimatedBudgetInr;
    const expectedInteriorDelta = explicitInterior - baseline.interiorCostInr;
    // Allow minor contingency % delta on top of interior delta
    expect(deltaInTotal).toBeGreaterThanOrEqual(expectedInteriorDelta);
    expect(deltaInTotal).toBeLessThanOrEqual(Math.round(expectedInteriorDelta * 1.15) + 5);
  });

  test('calculateConstructionTimeline11 includes 11 stages reaching 100% cumulative completion', () => {
    const cfg = createInitialStudioConfig(sampleSite, concepts[0]);
    const budget = calculateConstructionBudget(cfg, sampleSite, concepts[0]);
    const timeline = calculateConstructionTimeline11(cfg, defaultSchedule, budget);

    expect(timeline.stages).toHaveLength(11);
    expect(timeline.stages[0].name).toBe('Site Survey and Planning');
    expect(timeline.stages[10].name).toBe('Final Inspection and Handover');
    expect(timeline.stages[10].cumulativePct).toBe(100);
    expect(timeline.totalDays).toBeGreaterThan(150);

    // Basement + 3rd floor should lengthen overall duration
    const largerCfg = {
      ...cfg,
      floors: { ...cfg.floors, count: 4, basement: true },
    };
    const largerTimeline = calculateConstructionTimeline11(largerCfg, defaultSchedule, budget);
    expect(largerTimeline.totalDays).toBeGreaterThan(timeline.totalDays);
  });

  test('interior catalog presets, materials and room cost estimation respond dynamically', () => {
    expect(Object.keys(ARCHITECTURAL_STYLE_PRESETS)).toHaveLength(12);
    expect(Object.keys(INTERIOR_STYLES)).toHaveLength(13);
    expect(MATERIAL_SWATCHES).toHaveLength(16);

    const rooms = createDefaultRooms(2, 3);
    expect(rooms[0].label).toBe('Living room');
    expect(rooms[1].label).toBe('Kitchen');

    const map: Record<string, RoomInteriorConfig> = {};
    for (const r of rooms) {
      map[r.id] = createRoomInteriorConfig(r, 'Modern');
    }

    const baseCost = calculateInteriorCostEstimate(rooms, map, 1200000);
    expect(baseCost.totalInteriorCostInr).toBeGreaterThan(250000);

    // Upgrade Kitchen to have central Island & switch living room to Velvet upholstery
    const upgradedMap: Record<string, RoomInteriorConfig> = {
      ...map,
      [rooms[1].id]: { ...map[rooms[1].id], hasIsland: true, flooringMaterial: 'Marble' },
      [rooms[0].id]: { ...map[rooms[0].id], sofaUpholstery: 'Velvet' },
    };
    const higherCost = calculateInteriorCostEstimate(rooms, upgradedMap, 1200000);
    expect(higherCost.totalInteriorCostInr).toBeGreaterThan(baseCost.totalInteriorCostInr);
    expect(higherCost.kitchenInteriorCostInr).toBeGreaterThan(baseCost.kitchenInteriorCostInr);
  });

  test('generateFilterAwareRedesign cycles 6 variants while respecting selected architectural filters and 4-way 90° rotation', () => {
    const baseCfg = {
      ...createInitialStudioConfig(sampleSite, concepts[0]),
      architecturalStyle: 'Traditional Indian' as const,
      buildingType: 'Residential villa' as const,
      floors: {
        ...createInitialStudioConfig(sampleSite, concepts[0]).floors,
        count: 3,
        stiltParking: true,
      },
      rooms: createDefaultRooms(3, 4),
    };
    let curDesign = { ...concepts[0], floors: 3, bedrooms: 4, stilt: true };
    let curCfg: StudioConfig = baseCfg;

    const seenVariants = new Set<number>();
    for (let i = 0; i < REDESIGN_VARIANT_LABELS.length; i++) {
      const next = generateFilterAwareRedesign(sampleSite, curDesign, curCfg);
      seenVariants.add(next.variantIndex);
      expect(next.config.architecturalStyle).toBe('Traditional Indian');
      expect(next.config.buildingType).toBe('Residential villa');
      expect(next.design.floors).toBe(3);
      expect(next.design.bedrooms).toBe(4);
      expect(next.design.stilt).toBe(true);
      expect(['Sloped Mangalore Tile', 'Courtyard Overhang']).toContain(next.config.exterior.roofType);
      curDesign = next.design;
      curCfg = next.config;
    }
    expect(seenVariants.size).toBe(6);

    // 4-way 90° rotation support (0°, 90°, 180°, 270°)
    const r = calculate({ ...sampleSite, confirmed: true });
    for (const rot of [0, 90, 180, 270] as const) {
      const parsed = designSchema.parse({ ...concepts[0], rotation: rot, facadeVariant: 5 });
      const g = geometry(r, parsed);
      expect(g.width).toBe(rot % 180 === 90 ? concepts[0].depth : concepts[0].width);
      expect(g.depth).toBe(rot % 180 === 90 ? concepts[0].width : concepts[0].depth);
    }
  });
});
