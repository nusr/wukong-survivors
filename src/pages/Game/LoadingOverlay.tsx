import React from "react";
import styles from "./index.module.css";

const LoadingOverlay: React.FC = () => (
  <div className={styles.loadingOverlay} data-testid="loading-overlay">
    <div className={styles.loadingSpinner} data-testid="loading-spinner"></div>
  </div>
);

export default LoadingOverlay;
