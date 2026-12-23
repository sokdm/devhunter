import { GamificationSettings } from "../models/Gamification.js";
import { DEFAULT_XP_RULES, DEFAULT_LEVEL_THRESHOLDS, DEFAULT_LEAGUE_CONFIGS, type XpRule, type LevelThreshold, type LeagueConfig } from "@nexora/shared";

export interface Settings {
  xpRules: XpRule[];
  levelThresholds: LevelThreshold[];
  leagueConfigs: LeagueConfig[];
}

export async function getSettings(): Promise<Settings> {
  const doc = await GamificationSettings.findOne({ key: "default" }).lean();
  return {
    xpRules: (doc?.xpRules as XpRule[] | undefined)?.length ? (doc!.xpRules as XpRule[]) : DEFAULT_XP_RULES,
    levelThresholds: (doc?.levelThresholds as LevelThreshold[] | undefined)?.length ? (doc!.levelThresholds as LevelThreshold[]) : DEFAULT_LEVEL_THRESHOLDS,
    leagueConfigs: (doc?.leagueConfigs as LeagueConfig[] | undefined)?.length ? (doc!.leagueConfigs as LeagueConfig[]) : DEFAULT_LEAGUE_CONFIGS,
  };
}

export async function saveSettings(patch: Partial<Settings>) {
  return GamificationSettings.findOneAndUpdate(
    { key: "default" },
    { $set: { key: "default", ...patch } },
    { upsert: true, new: true },
  );
}

export function ruleFor(rules: XpRule[], source: string): XpRule {
  return rules.find((r) => r.source === source) ?? { source: source as XpRule["source"], amount: 0, enabled: false };
}
