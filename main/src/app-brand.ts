import { shell } from "electron";

/** 国服版产品名（托盘、对话框等处显示） */
export const APP_DISPLAY_NAME = "降临查价";

/** 国服版不接入上游 GitHub 自动更新，避免被不支持国服的上游版本覆盖 */
export const AUTO_UPDATES_ENABLED = false;

/** 只允许用系统浏览器打开 http/https 链接，拒绝 file:、自定义协议等 */
export function openExternalSafe(url: string): void {
  try {
    const { protocol } = new URL(url);
    if (protocol === "https:" || protocol === "http:") {
      void shell.openExternal(url);
    }
  } catch {
    // 无效链接直接忽略
  }
}
