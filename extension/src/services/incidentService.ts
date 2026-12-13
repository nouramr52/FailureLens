import * as vscode from 'vscode';
import { ActiveIncident } from '../types';

export class IncidentService {
  private activeIncident: ActiveIncident | null = null;
  private onIncidentChangedEmitter = new vscode.EventEmitter<ActiveIncident | null>();
  public readonly onIncidentChanged = this.onIncidentChangedEmitter.event;

  constructor() {
    // No incident source yet: stays null until telemetry / Model B feeds it.
    this.activeIncident = null;
  }

  public getActiveIncident(): ActiveIncident | null {
    return this.activeIncident;
  }

  public fireIncidentAlert(): void {
    if (!this.activeIncident) {
      return;
    }
    const config = vscode.workspace.getConfiguration('failurelens');
    const enabled = config.get<boolean>('notifications.enabled', true);
    if (!enabled) {
      return;
    }

    vscode.window.showErrorMessage(
      `🔥 FailureLens Alert: Incident ${this.activeIncident.id} (${this.activeIncident.severity}) linked to recent deployment!`,
      'Inspect Root Causes',
      'Dismiss'
    ).then((selection) => {
      if (selection === 'Inspect Root Causes') {
        vscode.commands.executeCommand('failurelens.inspectActiveIncident');
      }
    });
  }
}
