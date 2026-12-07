import React from "react";
import { useTranslation } from "react-i18next";
import { PERMANENT_UPGRADES } from "../../constant";
import {
  useShopLevel,
  useTotalGold,
  useSpentGold,
  useSaveStore,
} from "../../store";
import styles from "./index.module.css";
import type { PermanentUpgrade, PermanentUpgradeType } from "../../types/";
import { confirmModal } from "../../util";
import { toast } from "../../components";

interface ShopProps {
  onBack: () => void;
}

const ICONS_MAP: Record<PermanentUpgradeType, string> = {
  attack: "⚔️",
  health: "❤️",
  armor: "🛡️",
  luck: "🍀",
  speed: "⚡",
  expBonus: "📈",
  critRate: "🔫",
  magnetBonus: "🧲",
  collectRange: "🔍",
};

/** Format an upgrade effect value, e.g. 6 -> "+6", 0.04 -> "+4%" */
export const formatEffect = (upgrade: PermanentUpgrade, value: number) =>
  upgrade.isPercent
    ? `+${Math.round(value * 1000) / 10}%`
    : `+${Math.round(value * 100) / 100}`;

/** Raw per-level value used in "+{value} per level" descriptions */
const perLevelValue = (upgrade: PermanentUpgrade) => {
  const value = upgrade.effect(1);
  return upgrade.isPercent ? Math.round(value * 1000) / 10 : value;
};

const Shop: React.FC<ShopProps> = ({ onBack }) => {
  const [t] = useTranslation();
  const totalGold = useTotalGold();
  const spentGold = useSpentGold();

  const save = useShopLevel();

  const handlePurchase = (upgradeId: PermanentUpgradeType) => {
    const success = useSaveStore.getState().upgradePermanent(upgradeId);
    toast({
      message: success ? t("shop.purchased") : t("shop.notEnoughGold"),
      type: success ? "success" : "error",
      testId: "shop-toast",
      duration: 1.5,
    });
  };

  const handleResetUpgrades = () => {
    const message = `${t("shop.resetConfirm")}\n${t("shop.resetMessage", {
      refund: spentGold,
    })}`;
    if (confirmModal(message)) {
      const amount = useSaveStore.getState().resetPermanentUpgrades();
      toast({
        message: t("shop.resetComplete", { amount }),
        type: "success",
        testId: "shop-toast",
      });
    }
  };

  return (
    <div className="common-container">
      <h1 data-testid="shop-title">{t("shop.title")}</h1>

      <div className={styles.goldDisplay} data-testid="shop-gold-display">
        <span className={styles.goldIcon}>💰</span>
        <span className={styles.goldAmount}>{totalGold}</span>
      </div>
      <p className={styles.hint}>{t("shop.hint")}</p>

      <div className={styles.upgradesGrid} data-testid="upgrades-grid">
        {PERMANENT_UPGRADES.map((upgrade) => {
          const currentLevel = save[upgrade.id] || 0;
          const cost = upgrade.cost(currentLevel);
          const isMaxLevel = currentLevel >= upgrade.maxLevel;
          const canAfford = totalGold >= cost;
          const currentEffect = upgrade.effect(currentLevel);
          const nextEffect = upgrade.effect(currentLevel + 1);

          return (
            <div
              key={upgrade.id}
              className={styles.upgradeCard}
              data-testid={`upgrade-card-${upgrade.id}`}
            >
              <h3 className={styles.upgradeName}>
                {ICONS_MAP[upgrade.id]} {t(`upgrades.${upgrade.id}.name`)}
              </h3>
              <p className={styles.upgradeDescription}>
                {t(`upgrades.${upgrade.id}.description`, {
                  value: perLevelValue(upgrade),
                })}
              </p>

              <div className={styles.upgradeLevel}>
                <span className={styles.levelLabel}>{t("shop.level")}:</span>
                <span className={styles.levelValue}>
                  {currentLevel} / {upgrade.maxLevel}
                </span>
              </div>
              <div
                className={styles.levelBar}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={upgrade.maxLevel}
                aria-valuenow={currentLevel}
              >
                <div
                  className={styles.levelBarFill}
                  style={{
                    width: `${(currentLevel / upgrade.maxLevel) * 100}%`,
                  }}
                />
              </div>

              <div className={styles.upgradeEffect}>
                <span className={styles.effectLabel}>
                  {t("shop.effect")}:
                </span>
                <span className={styles.effectValue}>
                  {formatEffect(upgrade, currentEffect)}
                </span>
              </div>

              <div className={styles.upgradeNext}>
                <span className={styles.nextLabel}>{t("shop.next")}:</span>
                <span className={styles.nextValue}>
                  {isMaxLevel
                    ? t("shop.maxLevel")
                    : formatEffect(upgrade, nextEffect)}
                </span>
              </div>

              <button
                className="confirmButton"
                onClick={() => handlePurchase(upgrade.id)}
                disabled={!canAfford || isMaxLevel}
                title={
                  !isMaxLevel && !canAfford
                    ? t("shop.notEnoughGold")
                    : undefined
                }
                data-testid={`purchase-button-${upgrade.id}`}
              >
                {isMaxLevel
                  ? t("shop.maxLevel")
                  : canAfford
                    ? `${cost} 💰`
                    : `${cost} 💰 (-${cost - totalGold})`}
              </button>
            </div>
          );
        })}
      </div>

      <p className={styles.hint}>{t("shop.infoText")}</p>

      <div className="button-group">
        <button
          className="backButton"
          onClick={onBack}
          data-testid="shop-back-button"
        >
          {t("game.back")}
        </button>
        <button
          className="resetButton"
          onClick={handleResetUpgrades}
          disabled={spentGold <= 0}
          data-testid="reset-upgrades-button"
        >
          {t("shop.resetUpgrades")}
        </button>
      </div>
    </div>
  );
};

export default Shop;
