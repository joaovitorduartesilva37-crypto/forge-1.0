export function ForgeEmblem({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect x="6" y="4" width="20" height="5.5" rx="1.6" fill="#F97316" />
      <rect x="6" y="13.5" width="14.5" height="5" rx="1.6" fill="#FB923C" />
      <rect x="6" y="4" width="5.8" height="24" rx="1.6" fill="#F4F4F5" />
    </svg>
  );
}

export function SplashScreen() {
  return (
    <div className="splash-screen" role="status" aria-live="polite">
      <div className="splash-emblem">
        <ForgeEmblem size={34} />
      </div>
      <div className="splash-title">FORGE</div>
      <p className="splash-status">Inicializando armazenamento local...</p>
    </div>
  );
}
