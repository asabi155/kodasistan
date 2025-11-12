import * as vscode from 'vscode'

export interface Feedback {
  messageId: string
  vote: 'positive' | 'negative'
  comment?: string
  tabId: string
}

export class FeedbackHandler {
  private feedbacks: Map<string, Feedback> = new Map()

  async handleFeedback(feedback: Feedback): Promise<void> {
    this.feedbacks.set(feedback.messageId, feedback)
    
    const emoji = feedback.vote === 'positive' ? '👍' : '👎'
    vscode.window.showInformationMessage(
      `${emoji} Geri bildiriminiz için teşekkürler!`
    )
    
    console.log('Feedback kaydedildi:', feedback)
  }

  getFeedback(messageId: string): Feedback | undefined {
    return this.feedbacks.get(messageId)
  }

  getAllFeedbacks(): Feedback[] {
    return Array.from(this.feedbacks.values())
  }
}
