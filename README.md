# 房语AI大学生工作台

**把课表、期末和毕业计划，装进一间能点开的宿舍。**

上午有课，晚上要复习操作系统，六级报名和秋招网申也得盯。房语AI大学生工作台把这些事放进一个熟悉的场景：点书架找课程资料，点台灯开始专注，抬头就能看见墙上的倒计时。第一次打开，可以先逛一圈示例宿舍，再开一间自己的。

![房语AI大学生工作台的宿舍主屏，书架、台灯、倒计时和今日课表同屏展示](docs/images/dorm-dashboard.png)

## 一间宿舍里能做什么

| 在哪儿 | 能做什么 |
| --- | --- |
| 宿舍与书架 | 查看今天的课和任务，把笔记、文件、链接、复习卡放回对应学科。 |
| 台灯与学习计划 | 打开专注计时，记录学了多久，回看每周任务和专注统计。 |
| 成绩与证书墙 | 记录分数和 GPA，跟进四／六级、资格证、驾照与报名时间。 |
| 升学就业 | 并排规划考研、保研、留学、就业、考公考编，给每条路线记下节点。 |
| 宿舍生活 | 记录睡眠、运动、饮食和饮水，切换日常、专注、熄灯模式。 |
| AI 助手 | 按需接入自己的文字、图片、视频模型，用于复习问答、练习题、规划等场景。 |

[宿舍细节](docs/images/dorm-detail.png) · [学科资料](docs/images/course-library.png) · [证书与驾照](docs/images/certificates.png) · [升学就业](docs/images/career-planning.png)

截图使用示例同学数据。

## 在电脑上试一试

建议用桌面浏览器。需要 **Node.js 18 或更新版本**，无需安装 npm 依赖。

```bash
git clone https://github.com/fuxiworkspace-lgtm/fangyu-ai-workbench.git
cd fangyu-ai-workbench
node ai-proxy.js
```

浏览器打开 **http://127.0.0.1:8787/**。也可以在 Windows 双击 `start.cmd`，在 macOS 或 Linux 运行 `bash start.sh`。项目支持从 GitHub 的 **Code → Download ZIP** 下载，解压后用相同方式启动。

首次进入可选「先看看示例同学」或「直接用我自己的」。课表、资料、成绩和计划可以直接使用。想用 AI 时，在「设置 → AI 模型」填入服务商的 Base URL、API Key 和模型名。图片与视频各自配置，其参数和响应格式以所选服务商为准。

学习记录和资料保存在当前浏览器。使用 AI 时，该次请求的内容会发送到你配置的服务商，部分入口会带上相关的学习记录。API Key 存在工作台目录的本地 `config.json`。迁移前可在「设置 → 数据与备份」导出记录，课程上传附件需另行保留原件。

[完整安装说明](install.md) · [使用手册](MANUAL.md) · [更新记录](CHANGELOG.txt)

## 改成你自己的版本

可以 Fork，做成你们学校的课表、专业专属书架、社团宿舍主题，或为自己的模型网关补上适配。页面、插图场景和主要功能在 `index.html`，本地服务与模型转发在 `ai-proxy.js`。

项目基于米核大学生工作台修改。源码公开，按现有许可可修改、分发和商用。发布衍生版时保留许可全文和界面版权署名。详见 [原项目许可](LICENSE) 与 [版权及来源说明](NOTICE.md)。

## 找到房语AI

微信搜索 **Agent 房语Aing**，也可以扫下方二维码。欢迎来分享你的宿舍改版。功能建议和问题反馈可以发到本仓库的 Issues。

<img src="docs/images/fangyu-wechat.png" width="760" alt="微信搜索 Agent 房语Aing 的公众号二维码">

[发布文案与短视频口播](docs/launch-copy.md)
