# 安装 房语AI大学生工作台（自定义模型版）

本地运行的大学生工作台，管理课表、学科资料、成绩GPA、证书、升学就业规划、学习计划和宿舍生活。AI 能力由**你自己配置的模型 API**驱动，无需任何平台账号授权。

## 一、运行环境

- **Node.js 18 或更高版本**：未安装请到 https://nodejs.org/ 下载 LTS 版。
- **浏览器**：推荐 Chrome / Edge / Safari。
- **模型 API**：文字 / 图片 / 视频三类模型任选其一或全部，需自备对应服务商的 API Key（OpenAI 兼容接口）。不配置也能使用工作台全部本地功能，只是无法调用 AI 生成。

## 二、安装

解压压缩包到任意文件夹，保持所有文件在同一目录。包内文件：

```text
fangyu-ai-workbench/
├── index.html          工作台页面（单文件应用）
├── ai-proxy.js         本机桥接服务（配置读写 + 模型转发）
├── config.json         模型配置（首次保存模型配置时生成，含你的 API Key）
├── start.cmd           Windows 一键启动
├── start.sh            macOS / Linux 一键启动
├── access.html         兼容跳转页（无需授权）
├── SKILL.md            技能能力与执行规则
├── install.md          本安装说明
├── MANUAL.md           用户使用文档
├── manifest.json       名称、版本与简介
├── CHANGELOG.txt       版本变更记录
└── LICENSE             软件许可协议
```

## 三、启动

- **Windows**：双击 `start.cmd`。
- **macOS / Linux**：终端里运行 `bash start.sh`（或 `node ai-proxy.js`）。
- 启动后浏览器会自动打开 `http://127.0.0.1:8787/`；没自动打开就手动访问这个地址。
- 服务窗口可以最小化，但不要关闭；关闭后 AI 功能停止。
- 不要直接双击 `index.html`：那样无法调用本机配置服务。

## 四、配置模型（关键步骤）

1. 进入工作台后，打开「设置 → AI 模型」。
2. 分别填写**文字模型 / 图片模型 / 视频模型**三类配置：
   - **服务商预设**：选一个预设会自动填好 Base URL 与请求路径（OpenAI、DeepSeek、智谱、阿里百炼、Moonshot 等），也可选「自定义 / 网关」手动填。
   - **显示名称**：随便起，方便识别。
   - **模型名（model）**：服务商提供的模型 ID，如 `deepseek-chat`。
   - **Base URL**：API 根地址，如 `https://api.deepseek.com/v1`。
   - **API Key**：你的密钥，只保存在本机。
   - **请求路径**：默认 `/chat/completions`（文字）、`/images/generations`（图片）、`/videos/generations`（视频）；可填完整 URL 以适配任意网关。
   - **视频轮询路径**（可选）：与提交地址同源的异步结果查询路径，用 `{id}` 代表任务号。
3. 点「测试连接」确认可用，再点「保存三类模型配置」。保存后立即生效，无需重启。
4. 配置会写入工作台目录的 `config.json`，也可直接编辑该文件。

> 说明：文字模型用于所有对话与文字生成；图片、视频模型在「AI 助手」页顶部的「生成图片 / 生成视频」入口调用。三类互相独立，可只配其中一类。

## 五、常见服务商填写示例

| 服务商 | Base URL | 文字模型示例 | 请求路径 |
|---|---|---|---|
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` | `/chat/completions` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | `/chat/completions` |
| 智谱 | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` | `/chat/completions` |
| 阿里百炼 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` | `/chat/completions` |
| Moonshot | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` | `/chat/completions` |
| 自建/中转网关 | 你的网关地址 | 网关支持的模型名 | 按网关文档填 |

只要兼容 OpenAI 的 `/chat/completions`、`/images/generations` 格式，都能接入；路径不一致时直接在「请求路径」里填完整 URL。

## 六、更新与卸载

- 更新：用新版文件覆盖旧文件夹，浏览器内的学习数据与 config.json 不受影响。
- 卸载：直接删除解压文件夹；如需清空学习数据，请在浏览器中清除该站点数据。
- 清空模型配置：删除 `config.json`，下次保存时会重新生成文件。

## 七、隐私说明

- 课表、成绩、资料、计划和宿舍生活数据只保存在本机浏览器。
- API Key 只保存在本机 `config.json`，不写入页面、备份或日志，也不下发到浏览器。
- AI 请求由本机桥接服务直接转发到你填写的 API 地址，不经过任何中间服务器。
