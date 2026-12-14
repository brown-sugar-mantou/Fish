import { SaveError } from '../storage/types'

/** A player-facing message for a failure while starting the game. */
export function describeStartupError(e: unknown): string {
  if (e instanceof SaveError && e.code === 'newer-version') {
    return '這份存檔來自較新的版本，無法開啟，請更新遊戲。'
  }
  return '遊戲無法啟動，請重新整理頁面再試一次。'
}

/** A player-facing message for a failed save-code import. The running game is never changed by a failed import. */
export function describeImportError(e: unknown): string {
  if (e instanceof SaveError) {
    switch (e.code) {
      case 'invalid-code': return '這不是有效的存檔代碼，請確認有完整複製。'
      case 'newer-version': return '這份存檔來自較新的版本，無法匯入，請先更新遊戲。'
      case 'old-version': return '這份存檔來自改版前的舊版本，已無法匯入。'
      case 'storage-unavailable': return '瀏覽器無法儲存，已取消匯入，目前的進度沒有被更動。'
    }
  }
  return '匯入失敗，目前的進度沒有被更動。'
}
