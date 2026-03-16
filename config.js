window.APP_CONFIG = {
  pctFlex: 0.03,
  normalizePercentages: true,
  tolerancePercent: 0.02,
  toleranceAbsolute: 50,
  rounding: { digits: 0 },
  kitOrder: [
    "AG1",
    "AT2 Lite",
    "AT2",
    "AT2 Max",
    "AH2",
    "AH2 Max",
    "AS2",
    "AS2 Max"
  ],
  tierOrderMap: {
    "<20": 1,
    ">=20 & <50": 2,
    ">=50 & <100": 3,
    ">=100": 4,
    ">=20 & <100": 2.5
  },
      outputComponents: [
    { key: "terminal", label: "\u7ec8\u7aef/\u5e73\u677f" },
    { key: "gnss", label: "GNSS\u63a5\u6536\u673a" },
    { key: "steering", label: "\u65b9\u5411\u76d8" },
    { key: "harness", label: "\u7ebf\u675f" },
    { key: "radio", label: "\u7535\u53f0\u5929\u7ebf" },
    { key: "attitude", label: "\u59ff\u6001\u89d2\u5ea6\u4f20\u611f\u5668" },
    { key: "activation", label: "\u6fc0\u6d3b\u7801" },
    { key: "software", label: "\u8f6f\u4ef6" }
  ],
  componentPctRanges: {
    radio: { maxPct: 0.02 }
  },
  globalMinPrices: {
    radio: 1
  },
  kits: {
    "AG1": {
      components: {
        terminal: 0.2,
        gnss: 0.55,
        harness: 0.1,
        radio: 0.01,
        software: 0.14
      },
      elastic: ["harness"]
    },
    "AT2 Lite": {
      components: {
        terminal: 0.1,
        gnss: 0.3,
        steering: 0.3,
        harness: 0.1,
        radio: 0.01,
        attitude: 0.1,
        software: 0.19
      },
      elastic: ["harness", "steering"]
    },
    "AT2": {
      components: {
        terminal: 0.18,
        gnss: 0.2,
        steering: 0.2,
        harness: 0.1,
        radio: 0.02,
        attitude: 0.05,
        software: 0.3
      },
      elastic: ["terminal"]
    },
    "AT2 Max": {
      components: {
        terminal: 0.3,
        gnss: 0.2,
        steering: 0.2,
        harness: 0.1,
        attitude: 0.05,
        radio: 0.01,
        software: 0.19
      },
      fixedByTier: {
        terminal: {
          "<20": 670,
          ">=20 & <50": 665,
          ">=50 & <100": 575,
          ">=100": 550
        }
      },
      elastic: ["terminal"]
    },
    "AH2": {
      components: {
        terminal: 0.25,
        gnss: 0.25,
        harness: 0.24,
        attitude: 0.05,
        radio: 0.01,
        activation: 0.1,
        software: 0.1
      },
      elastic: ["harness", "activation"]
    },
    "AH2 Max": {
      components: {
        terminal: 0.25,
        gnss: 0.25,
        harness: 0.24,
        attitude: 0.05,
        radio: 0.01,
        activation: 0.1,
        software: 0.1
      },
      elastic: ["harness", "activation"]
    },
    "AS2": {
      components: {
        terminal: 0.17,
        gnss: 0.25,
        harness: 0.17,
        radio: 0.01,
        activation: 0.3,
        software: 0.1
      },
      elastic: ["harness", "activation"]
    },
    "AS2 Max": {
      components: {
        terminal: 0.17,
        gnss: 0.25,
        harness: 0.17,
        radio: 0.01,
        activation: 0.3,
        software: 0.1
      },
      elastic: ["harness", "activation"]
    }
  },
  lockGroups: [
    { id: "radio_all", component: "radio", kits: "ALL", byTier: true, method: "average" },
    { id: "gnss_shared", component: "gnss", kits: ["AT2", "AT2 Max", "AH2", "AS2"], byTier: true, method: "average" },
    { id: "attitude_shared", component: "attitude", kits: ["AT2 Lite", "AT2", "AT2 Max", "AH2", "AH2 Max", "AS2", "AS2 Max"], byTier: true, method: "average" },
    { id: "harness_shared", component: "harness", kits: ["AT2", "AT2 Max"], byTier: true, method: "average" },
    { id: "steering_shared", component: "steering", kits: ["AT2 Lite", "AT2", "AT2 Max"], byTier: true, method: "average" },
    { id: "base_terminal", component: "terminal", kits: ["AG1", "AT2 Lite"], byTier: true, method: "average" },
    { id: "base_gnss", component: "gnss", kits: ["AG1", "AT2 Lite"], byTier: true, method: "average" },
    { id: "base_software", component: "software", kits: ["AG1", "AT2 Lite"], byTier: true, method: "average" },
    { id: "standard_terminal", component: "terminal", kits: ["AT2", "AH2", "AS2"], byTier: true, method: "average" },
    { id: "standard_software", component: "software", kits: ["AT2", "AH2", "AS2"], byTier: true, method: "average" }
  ],
  softwareGroups: [
    { id: "base_sw", kits: ["AG1", "AT2 Lite"], component: "software", constantAcrossTiers: true, method: "average" },
    { id: "flagship_sw", kits: ["AT2 Max", "AS2 Max", "AH2 Max"], component: "software", constantAcrossTiers: true, method: "average" }
  ],
  sharedTierMonotonic: [
    {
      id: "attitude_shared_tiers",
      component: "attitude",
      kits: ["AT2 Lite", "AT2", "AT2 Max", "AH2", "AH2 Max", "AS2", "AS2 Max"],
      method: "average"
    },
    {
      id: "terminal_base_tiers",
      component: "terminal",
      kits: ["AG1", "AT2 Lite"],
      method: "average"
    },
    {
      id: "gnss_base_tiers",
      component: "gnss",
      kits: ["AG1", "AT2 Lite"],
      method: "average"
    },
    {
      id: "gnss_standard_tiers",
      component: "gnss",
      kits: ["AT2", "AT2 Max", "AH2", "AS2"],
      method: "average"
    },
    {
      id: "harness_shared_tiers",
      component: "harness",
      kits: ["AT2", "AT2 Max"],
      method: "average"
    },
    {
      id: "software_standard_tiers",
      component: "software",
      kits: ["AT2", "AH2", "AS2"],
      method: "average"
    },
    {
      id: "terminal_drop_limit_standard",
      component: "terminal",
      kits: ["AT2", "AH2", "AS2"],
      method: "average",
      minStepRatio: 0.6
    }
  ],
  verticalMonotonic: [
    { id: "terminal_nonincrease", component: "terminal", kits: "ALL" },
    { id: "gnss_nonincrease", component: "gnss", kits: "ALL" },
    { id: "harness_nonincrease", component: "harness", kits: "ALL" },
    { id: "software_nonincrease", component: "software", kits: "ALL" },
    { id: "radio_nonincrease", component: "radio", kits: "ALL" }
  ],
  relativeConstraints: [
    {
      id: "max_sw_vs_standard",
      targetKit: "AT2 Max",
      targetComponent: "software",
      referenceKits: ["AT2", "AH2", "AS2"],
      referenceComponent: "software",
      deltaMin: 30,
      deltaMax: 70
    },
    {
      id: "max_gnss_vs_standard_sw",
      targetKit: "AT2 Max",
      targetComponent: "gnss",
      referenceKits: ["AT2", "AH2", "AS2"],
      referenceComponent: "software",
      deltaMin: 30,
      deltaMax: 70
    }
  ],
  tierRelativeConstraints: [
    {
      id: "base_gnss_below_standard",
      component: "gnss",
      targetKits: ["AG1", "AT2 Lite"],
      referenceKits: ["AT2", "AT2 Max", "AH2", "AS2"],
      method: "average",
      deltaMax: -1
    }
  ],
  deltaAbsorptionRules: [
    {
      id: "standard_terminal_for_at2",
      type: "shared",
      component: "terminal",
      kits: ["AT2", "AH2", "AS2"],
      driverKit: "AT2",
      direction: "increase"
    },
    {
      id: "max_terminal_for_at2max",
      type: "single",
      component: "terminal",
      kits: ["AT2 Max"],
      direction: "increase",
      tiers: ["<20", ">=20 & <50", ">=100"]
    },
    {
      id: "activation_for_ah2",
      type: "single",
      component: "activation",
      kits: ["AH2"],
      direction: "decrease",
      tiers: ["<20", ">=20 & <50"]
    },
    {
      id: "activation_for_as2",
      type: "single",
      component: "activation",
      kits: ["AS2"],
      direction: "decrease"
    },
    {
      id: "harness_for_base",
      type: "single",
      component: "harness",
      kits: ["AG1", "AT2 Lite"],
      direction: "both"
    }
  ],
  forceZeroDelta: true,
  forceZeroPasses: 4,
  forceZeroIgnorePct: true,
  verticalIgnoreComponents: ["activation"],
  specialRules: {
    harnessMinByKit: {
      "AG1": 100,
      "AT2 Lite": 120
    },
    harnessMaxByKit: {
      "AS2": 380,
      "AH2": 380
    },
    harnessMinAboveByKit: {
      "AT2 Lite": { kit: "AG1", delta: 20 }
    }
  },
  useRadioSeed: false,
  radioSeedByTier: {
    "<20": 25
  }
};
