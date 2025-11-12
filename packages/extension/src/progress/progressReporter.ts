import * as vscode from 'vscode'

export class ProgressReporter {
  private progress?: vscode.Progress<{ message?: string; increment?: number }>

  async withProgress<T>(
    title: string,
    task: (reporter: ProgressReporter) => Promise<T>
  ): Promise<T> {
    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title,
        cancellable: false
      },
      async (progress) => {
        this.progress = progress
        try {
          return await task(this)
        } finally {
          this.progress = undefined
        }
      }
    )
  }

  report(message: string, increment?: number) {
    this.progress?.report({ message, increment })
  }
}
