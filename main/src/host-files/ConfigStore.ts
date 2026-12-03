import type { ServerEvents } from "../server";
import { app } from "electron";
import fs from "fs/promises";
import path from "path";

export class ConfigStore {
  private isTmpFile = false;
  private cfgPath = path.join(
    app.getPath("userData"),
    "apt-data",
    "config.json",
  );

  constructor(server: ServerEvents) {
    server.onEventAnyClient("CLIENT->MAIN::save-config", (cfg) => {
      this.save(cfg.contents, cfg.isTemporary);
      server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::config-changed",
        payload: { contents: cfg.contents },
      });
    });
  }

  async load(): Promise<string | null> {
    let contents: string | null = null;
    try {
      contents = await fs.readFile(this.cfgPath, "utf8");
    } catch {}
    if (contents == null) {
      contents = await this.loadLegacyConfig();
    }
    return contents;
  }

  /**
   * 首次启动降临查价时，沿用旧版 Exiled Exchange 2 的配置（快捷键、赛季等）。
   * 只读取不修改旧文件；下次保存时会写入降临查价自己的配置目录。
   */
  private async loadLegacyConfig(): Promise<string | null> {
    const legacyPath = path.join(
      app.getPath("appData"),
      "exiled-exchange-2",
      "apt-data",
      "config.json",
    );
    if (path.resolve(legacyPath) === path.resolve(this.cfgPath)) return null;
    try {
      return await fs.readFile(legacyPath, "utf8");
    } catch {
      return null;
    }
  }

  private async save(contents: string, tmp: boolean) {
    if (process.env.VITE_DEV_SERVER_URL) return;

    if (tmp && !this.isTmpFile) {
      this.cfgPath += ".tmp";
      this.isTmpFile = true;
    }
    try {
      await fs.mkdir(path.dirname(this.cfgPath), { recursive: true });
      await fs.writeFile(this.cfgPath, contents);
    } catch {
      app.exit(1);
    }
  }
}
