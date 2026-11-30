import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error.message || 'Ocorreu um erro inesperado na interface do FORGE.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Mantém o aplicativo silencioso sem enviar telemetria externa
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="splash-screen" role="alert">
          <div className="empty-state-icon" aria-hidden="true">
            <AlertTriangle size={24} color="#f87171" />
          </div>
          <h1 className="page-title" style={{ textAlign: 'center' }}>
            Algo deu errado
          </h1>
          <p className="empty-state-description">
            Seus dados no IndexedDB permanecem intactos. Recarregue o aplicativo
            para continuar.
          </p>
          <p className="field-hint">{this.state.errorMessage}</p>
          <Button variant="primary" onClick={this.handleReload}>
            <RotateCcw size={17} />
            Recarregar FORGE
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
