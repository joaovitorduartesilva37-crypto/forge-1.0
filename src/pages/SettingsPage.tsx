import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  Check,
  Database,
  Download,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useStorageInfo } from '../hooks/useStorageInfo';
import {
  clearAllLocalData,
  downloadBackupJson,
  importBackupPayload,
  type BackupImportMode,
} from '../services/backupService';
import { usePwaStore } from '../store/usePwaStore';
import { useRestTimerStore } from '../store/useRestTimerStore';
import { useSettingsStore } from '../store/useSettingsStore';
import type { WeightUnit } from '../types/entities';
import {
  parseAndValidateBackup,
  type BackupPreview,
  type ForgeBackupPayload,
} from '../utils/backupValidation';
import { formatRestDuration, formatWorkoutDatePtBr } from '../utils/date';

const REST_PRESETS = [60, 90, 120, 150, 180] as const;

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'Indisponível';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsPage() {
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const loadSettings = useSettingsStore((s) => s.loadSettings);
  const stopRestTimer = useRestTimerStore((s) => s.stop);
  const storage = useStorageInfo();

  const isOnline = useOnlineStatus();
  const needRefresh = usePwaStore((s) => s.needRefresh);
  const offlineReady = usePwaStore((s) => s.offlineReady);
  const isUpdating = usePwaStore((s) => s.isUpdating);
  const applyUpdate = usePwaStore((s) => s.applyUpdate);

  const [nameInput, setNameInput] = useState(settings.displayName);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const lastSavedRef = useRef(settings.displayName);
  const feedbackTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const [pendingBackup, setPendingBackup] = useState<{
    payload: ForgeBackupPayload;
    preview: BackupPreview;
    filename: string;
  } | null>(null);
  const [importMode, setImportMode] = useState<BackupImportMode>('replace');
  const [isImporting, setIsImporting] = useState(false);

  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    setNameInput(settings.displayName);
    lastSavedRef.current = settings.displayName;
  }, [settings.displayName]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  async function commitDisplayName() {
    const trimmed = nameInput.trim();
    if (trimmed === lastSavedRef.current) {
      if (nameInput !== trimmed) {
        setNameInput(trimmed);
      }
      return;
    }

    lastSavedRef.current = trimmed;
    setNameInput(trimmed);
    await updateSettings({ displayName: trimmed });

    setSavedFeedback(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSavedFeedback(false);
    }, 1800);
  }

  function handleNameKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void commitDisplayName();
      event.currentTarget.blur();
    }
  }

  function handleUnitChange(unit: WeightUnit) {
    if (unit !== settings.weightUnit) {
      void updateSettings({ weightUnit: unit });
    }
  }

  function handleRestChange(seconds: number) {
    const clamped = Math.max(15, Math.min(600, seconds));
    void updateSettings({ defaultRestSeconds: clamped });
  }

  async function handleExportBackup() {
    if (isExporting) return;
    setBackupError(null);
    setBackupNotice(null);
    setIsExporting(true);
    try {
      const filename = await downloadBackupJson();
      setBackupNotice(`Backup exportado com sucesso (${filename}).`);
    } catch (err) {
      setBackupError(
        err instanceof Error
          ? err.message
          : 'Não foi possível exportar os dados locais.'
      );
    } finally {
      setIsExporting(false);
    }
  }

  function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBackupError(null);
    setBackupNotice(null);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const { payload, preview } = parseAndValidateBackup(text);
        setImportMode('replace');
        setPendingBackup({ payload, preview, filename: file.name });
      } catch (err) {
        setBackupError(
          err instanceof Error
            ? err.message
            : 'Arquivo de backup inválido.'
        );
      }
    };
    reader.onerror = () => {
      setBackupError('Não foi possível ler o arquivo selecionado.');
    };
    reader.readAsText(file, 'utf-8');
  }

  async function handleConfirmImport() {
    if (!pendingBackup || isImporting) return;
    setIsImporting(true);
    setBackupError(null);
    try {
      await importBackupPayload(pendingBackup.payload, importMode);
      await loadSettings();
      storage.refresh();
      setPendingBackup(null);
      setBackupNotice(
        importMode === 'replace'
          ? 'Backup restaurado com sucesso (dados anteriores substituídos).'
          : 'Backup mesclado com sucesso aos seus dados locais.'
      );
    } catch (err) {
      setBackupError(
        err instanceof Error
          ? err.message
          : 'Falha ao importar o backup no armazenamento local.'
      );
    } finally {
      setIsImporting(false);
    }
  }

  async function handleConfirmClearAll() {
    if (isClearing) return;
    setIsClearing(true);
    setBackupError(null);
    setBackupNotice(null);
    try {
      stopRestTimer();
      await clearAllLocalData();
      await loadSettings();
      storage.refresh();
      setClearDialogOpen(false);
      setBackupNotice('Todos os dados locais foram limpos.');
    } catch (err) {
      setBackupError(
        err instanceof Error
          ? err.message
          : 'Não foi possível limpar os dados locais.'
      );
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <span className="page-eyebrow">Preferências</span>
        <h1 className="page-title">Configurações</h1>
        <p className="page-subtitle">
          Todas as alterações são salvas automaticamente no dispositivo.
        </p>
      </header>

      <Card>
        <div className="settings-group">
          <div className="field-stack">
            <div className="field-label-row">
              <label htmlFor="display-name-input" className="field-label">
                Nome de exibição
              </label>
              {savedFeedback ? (
                <span className="save-indicator" role="status" aria-live="polite">
                  <Check size={14} />
                  Salvo
                </span>
              ) : null}
            </div>
            <p className="field-hint">
              Usado na saudação da tela inicial. Pressione Enter ou saia do
              campo para salvar.
            </p>
            <input
              id="display-name-input"
              type="text"
              className="forge-input"
              placeholder="Como prefere ser chamado?"
              maxLength={40}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={() => void commitDisplayName()}
              onKeyDown={handleNameKeyDown}
            />
          </div>

          <div className="field-stack">
            <span className="field-label">Unidade de peso</span>
            <div
              className="segmented-control"
              role="radiogroup"
              aria-label="Unidade de peso"
            >
              <button
                type="button"
                role="radio"
                aria-checked={settings.weightUnit === 'kg'}
                className={`segmented-option ${
                  settings.weightUnit === 'kg' ? 'is-selected' : ''
                }`}
                onClick={() => handleUnitChange('kg')}
              >
                Quilogramas (kg)
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={settings.weightUnit === 'lb'}
                className={`segmented-option ${
                  settings.weightUnit === 'lb' ? 'is-selected' : ''
                }`}
                onClick={() => handleUnitChange('lb')}
              >
                Libras (lb)
              </button>
            </div>
          </div>

          <div className="field-stack">
            <div className="info-row">
              <span className="field-label">Duração padrão do descanso</span>
              <span className="info-row-value">
                {formatRestDuration(settings.defaultRestSeconds)}
              </span>
            </div>
            <div className="preset-row">
              {REST_PRESETS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  className={`preset-chip ${
                    settings.defaultRestSeconds === seconds ? 'is-selected' : ''
                  }`}
                  onClick={() => handleRestChange(seconds)}
                >
                  {formatRestDuration(seconds)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="section-header">
          <h2 className="section-title">Preferências de interface</h2>
        </div>

        <div className="toggle-row">
          <div>
            <div className="field-label">Manter tela ativa no treino</div>
            <div className="field-hint">
              Evita bloqueio automático durante sessões em andamento (quando
              suportado pelo navegador).
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.preferences.keepScreenAwake}
            aria-label="Manter tela ativa no treino"
            className={`toggle-switch ${
              settings.preferences.keepScreenAwake ? 'is-on' : ''
            }`}
            onClick={() =>
              void updateSettings({
                preferences: {
                  ...settings.preferences,
                  keepScreenAwake: !settings.preferences.keepScreenAwake,
                },
              })
            }
          />
        </div>

        <div className="toggle-row">
          <div>
            <div className="field-label">Feedback tátil</div>
            <div className="field-hint">
              Vibração sutil ao concluir séries e no fim do descanso, quando
              suportado.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.preferences.hapticFeedback}
            aria-label="Feedback tátil"
            className={`toggle-switch ${
              settings.preferences.hapticFeedback ? 'is-on' : ''
            }`}
            onClick={() =>
              void updateSettings({
                preferences: {
                  ...settings.preferences,
                  hapticFeedback: !settings.preferences.hapticFeedback,
                },
              })
            }
          />
        </div>

        <div className="toggle-row">
          <div>
            <div className="field-label">Reduzir animações</div>
            <div className="field-hint">
              Minimiza transições visuais para resposta imediata.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.preferences.reducedMotion}
            aria-label="Reduzir animações"
            className={`toggle-switch ${
              settings.preferences.reducedMotion ? 'is-on' : ''
            }`}
            onClick={() =>
              void updateSettings({
                preferences: {
                  ...settings.preferences,
                  reducedMotion: !settings.preferences.reducedMotion,
                },
              })
            }
          />
        </div>
      </Card>

      <Card>
        <div className="section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={17} color="#f97316" />
            <h2 className="section-title">Backup dos dados (JSON)</h2>
          </div>
          <Badge variant="accent">100% local</Badge>
        </div>

        <p className="field-hint" style={{ marginBottom: 14 }}>
          Exporte um arquivo JSON com suas rotinas, treinos, séries e
          configurações para guardar uma cópia de segurança ou transferir para
          outro celular.
        </p>

        {backupNotice ? (
          <div className="inline-notice" role="status" style={{ marginBottom: 12 }}>
            <Check size={17} color="#f97316" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{backupNotice}</span>
          </div>
        ) : null}

        {backupError ? (
          <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>
            {backupError}
          </div>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Selecionar arquivo JSON de backup"
          onChange={handleFileSelected}
        />

        <div className="hero-actions">
          <Button
            variant="primary"
            fullWidth
            disabled={isExporting}
            onClick={() => void handleExportBackup()}
          >
            <Download size={16} />
            {isExporting ? 'Exportando...' : 'Exportar backup'}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            Importar backup
          </Button>
        </div>
      </Card>

      <Card>
        <div className="section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Database size={17} color="#f97316" />
            <h2 className="section-title">Armazenamento local e PWA</h2>
          </div>
          <Badge variant={storage.isConnected ? 'success' : 'neutral'}>
            {storage.isConnected ? 'IndexedDB ativo' : 'Indisponível'}
          </Badge>
        </div>

        <div className="info-list">
          <div className="info-row">
            <span className="info-row-label">Conexão atual</span>
            <span className="info-row-value" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {isOnline ? <Wifi size={14} color="#22c55e" /> : <WifiOff size={14} color="#f59e0b" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Cache offline (PWA)</span>
            <span className="info-row-value">
              {offlineReady ? 'Pronto para uso offline' : 'Ativo'}
            </span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Banco local</span>
            <span className="info-row-value">
              {storage.dbName} (v{storage.schemaVersion})
            </span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Rotinas salvas</span>
            <span className="info-row-value">{storage.routinesCount}</span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Treinos registrados</span>
            <span className="info-row-value">{storage.workoutsCount}</span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Séries registradas</span>
            <span className="info-row-value">{storage.setLogsCount}</span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Nomes no catálogo</span>
            <span className="info-row-value">{storage.catalogCount}</span>
          </div>
          <div className="info-row">
            <span className="info-row-label">Espaço utilizado</span>
            <span className="info-row-value">
              {storage.isLoading
                ? 'Calculando...'
                : `${formatBytes(storage.usageBytes)} / ${formatBytes(
                    storage.quotaBytes
                  )}`}
            </span>
          </div>
        </div>

        {needRefresh ? (
          <div style={{ marginTop: 16 }}>
            <Button
              variant="primary"
              fullWidth
              disabled={isUpdating}
              onClick={() => void applyUpdate()}
            >
              <RefreshCw size={16} />
              {isUpdating
                ? 'Aplicando atualização...'
                : 'Atualizar para nova versão do FORGE'}
            </Button>
          </div>
        ) : null}
      </Card>

      <Card compact>
        <div className="section-header">
          <h2 className="section-title">Zona de dados</h2>
          <Badge variant="neutral">Irreversível</Badge>
        </div>
        <p className="field-hint" style={{ marginBottom: 14 }}>
          Apaga todas as rotinas, treinos, séries e nomes salvos neste
          dispositivo. Recomendamos exportar um backup antes.
        </p>
        <Button
          variant="danger"
          fullWidth
          onClick={() => setClearDialogOpen(true)}
        >
          <Trash2 size={16} />
          Apagar todos os dados locais
        </Button>
      </Card>

      <Modal
        open={Boolean(pendingBackup)}
        title="Confirmar importação"
        subtitle={pendingBackup ? pendingBackup.filename : undefined}
        onClose={() => setPendingBackup(null)}
        closeDisabled={isImporting}
        size="compact"
        footer={
          <div className="modal-actions-row">
            <Button
              variant="secondary"
              fullWidth
              disabled={isImporting}
              onClick={() => setPendingBackup(null)}
            >
              Cancelar
            </Button>
            <Button
              variant={importMode === 'replace' ? 'danger' : 'primary'}
              fullWidth
              disabled={isImporting}
              onClick={() => void handleConfirmImport()}
            >
              {isImporting
                ? 'Importando...'
                : importMode === 'replace'
                  ? 'Substituir dados'
                  : 'Mesclar dados'}
            </Button>
          </div>
        }
      >
        {pendingBackup ? (
          <div className="settings-group">
            <div className="info-list">
              <div className="info-row">
                <span className="info-row-label">Exportado em</span>
                <span className="info-row-value">
                  {formatWorkoutDatePtBr(pendingBackup.preview.exportedAt)}
                </span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Rotinas</span>
                <span className="info-row-value">
                  {pendingBackup.preview.routinesCount}
                </span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Treinos</span>
                <span className="info-row-value">
                  {pendingBackup.preview.workoutsCount}
                </span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Séries</span>
                <span className="info-row-value">
                  {pendingBackup.preview.setLogsCount}
                </span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Nomes no catálogo</span>
                <span className="info-row-value">
                  {pendingBackup.preview.catalogCount}
                </span>
              </div>
            </div>

            <div className="field-stack">
              <span className="field-label">Modo de importação</span>
              <div
                className="segmented-control"
                role="radiogroup"
                aria-label="Modo de importação"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={importMode === 'replace'}
                  className={`segmented-option ${
                    importMode === 'replace' ? 'is-selected' : ''
                  }`}
                  onClick={() => setImportMode('replace')}
                >
                  Substituir tudo
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={importMode === 'merge'}
                  className={`segmented-option ${
                    importMode === 'merge' ? 'is-selected' : ''
                  }`}
                  onClick={() => setImportMode('merge')}
                >
                  Mesclar
                </button>
              </div>
              <p className="field-hint">
                {importMode === 'replace'
                  ? 'Apaga os registros atuais deste dispositivo e restaura exatamente o conteúdo do arquivo.'
                  : 'Mantém seus registros atuais e adiciona ou atualiza os itens presentes no arquivo.'}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={clearDialogOpen}
        title="Apagar todos os dados?"
        description="Todas as rotinas, treinos, séries registradas e o catálogo de nomes serão removidos permanentemente deste aparelho."
        confirmLabel="Apagar tudo"
        tone="danger"
        isBusy={isClearing}
        onConfirm={() => void handleConfirmClearAll()}
        onCancel={() => setClearDialogOpen(false)}
      />
    </>
  );
}
