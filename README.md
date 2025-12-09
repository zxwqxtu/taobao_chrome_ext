# 淘宝/天猫商品抓取Chrome扩展

这个Chrome扩展用于自动抓取淘宝和天猫商品的SKU信息和详细描述，并上报到指定API。

## 🚀 功能特性

### 📊 数据抓取
1. **SKU信息抓取** - 自动获取页面源代码并上报
2. **商品描述抓取** - 拦截getdesc API请求，智能处理JSONP响应并上报

### 🏪 支持平台
- ✅ **淘宝商品页面** - `https://item.taobao.com/item.htm*`
- ✅ **天猫商品页面** - `https://detail.tmall.com/item.htm*`

### 🔄 可配置上报
- **上报地址**：用户必须在插件弹窗中自定义配置
- **上报格式**：`application/json`
- **实时处理**：页面加载和API响应时自动触发

## 📥 安装使用

### 1. 安装扩展
1. 打开Chrome浏览器
2. 访问 `chrome://extensions/`
3. 开启"开发者模式"（右上角开关）
4. 点击"加载已解压的扩展程序"
5. 选择本项目文件夹

### 2. 使用方法
1. **配置上报地址**：点击插件图标，在弹窗中输入上报API地址并保存（必须配置）
2. **访问商品页面**：打开任意淘宝或天猫商品页面
3. **自动工作**：扩展会自动检测页面并开始抓取数据
4. **查看日志**：打开开发者工具 (F12) 查看Console控制台

### 3. 控制台输出示例
```
🚀🚀🚀 淘宝/天猫商品JSONP拦截器启动
✅ 检测到淘宝/天猫商品页面
🆔 商品ID: 900809845478
📄 开始获取页面源代码并上报...
📊 页面源代码长度: 234567
📤 上报item数据
✅ item数据上报响应: 200

🎯🎯🎯 MutationObserver检测到目标JSONP script!
🚀 启动直接请求策略...
🎉🎉🎉 === 直接请求获取到getdesc数据 ===
✅ getdesc数据处理成功
📤 上报desc数据
✅ desc数据上报响应: 200
```

## 📊 数据格式

### SKU信息上报 (type="item")
```json
{
  "type": "item",
  "item_id": "900809845478",
  "json_html": "<!DOCTYPE html><html>...</html>"
}
```

### 商品描述上报 (type="desc")
```json
{
  "type": "desc",
  "item_id": "900809845478",
  "json_html": {
    "model": "<div>商品描述HTML内容</div>",
    "其他字段": "..."
  }
}
```

## 🔧 技术实现

### 核心技术
- **Manifest V3** - 使用最新的Chrome扩展API
- **多维度拦截** - XMLHttpRequest、fetch、JSONP script监控
- **直接请求策略** - 绕过回调时机问题，确保数据获取成功
- **智能数据处理** - fixjson函数处理JSONP格式

### 拦截机制
1. **XMLHttpRequest拦截** - 监控XHR请求
2. **Fetch API拦截** - 监控fetch请求
3. **Script标签监控** - 检测JSONP请求
4. **全局变量监控** - 捕获回调函数
5. **页面内直接监控** - 最强拦截模式
6. **Document创建监控** - 捕获瞬时script标签
7. **预设拦截器** - 抢先占据回调函数名
8. **直接请求** - 重新请求API获取数据

### 数据处理流程
```
页面加载 → 提取商品ID → 获取页面源代码 → 上报item数据
    ↓
检测JSONP → 提取URL和回调名 → 直接请求API → fixjson处理 → 上报desc数据
```

## 📁 文件结构

```
taobao_ext/
├── manifest.json    # 扩展配置文件，定义权限和匹配规则
├── content.js       # 核心脚本，负责数据抓取和上报
├── background.js    # 后台脚本，监听网络请求
├── popup.html       # 扩展弹窗界面
├── mtop-api.js      # MTOP API相关功能
└── README.md        # 使用说明文档
```

## ⚡ 核心函数

### fixjson函数
处理JSONP响应的核心函数：
```javascript
function fixjson(responseTxt) {
    responseTxt = responseTxt.trim().replace(/;$/, '');

    if (responseTxt.endsWith(')')) {
        const i = responseTxt.indexOf('(');
        if (i === -1) return null;
        responseTxt = responseTxt.substring(i + 1, responseTxt.length - 1);
    }

    try {
        const arr = JSON.parse(responseTxt);
        if (arr.ret && arr.ret[0] === "SUCCESS::调用成功") {
            return arr.data;
        }
        return null;
    } catch (error) {
        return null;
    }
}
```

### 商品ID提取
```javascript
function getItemId() {
    const url = window.location.href;
    const idMatch = url.match(/[?&]id=([^&]+)/);
    return idMatch ? idMatch[1] : null;
}
```

## 🛡️ 权限说明

扩展需要以下权限：
- `activeTab` - 访问当前标签页
- `webRequest` - 监听网络请求
- `storage` - 本地存储
- `scripting` - 脚本注入

### 域名权限
- `https://*.taobao.com/*` - 淘宝域名
- `https://*.tmall.com/*` - 天猫域名
- `https://h5api.m.taobao.com/*` - 淘宝API
- `https://*/*` - 允许访问任意HTTPS域名（用于可配置的上报地址）

## 🔍 故障排除

### 常见问题

0. **未配置上报地址**
   - 点击插件图标配置上报API地址
   - 确认地址格式正确并保存

1. **扩展无响应**
   - 检查是否在支持的商品页面
   - 确认扩展已正确加载
   - 查看控制台是否有错误信息

2. **数据上报失败**
   - 检查是否已配置上报地址
   - 检查网络连接
   - 确认API地址可访问
   - 查看控制台网络请求状态

3. **无法提取商品ID**
   - 确认URL格式正确（包含?id=参数）
   - 检查页面是否完全加载

### 调试模式
打开Chrome开发者工具，在Console中查看详细日志：
- 🚀 启动信息
- 🎯 检测信息
- 📤 上报信息
- ✅ 成功信息
- ❌ 错误信息

## 📝 版本历史

- **v1.0** - 基础功能实现
  - 支持淘宝和天猫商品页面
  - SKU信息和商品描述抓取
  - 可配置上报地址功能
  - 多重拦截机制保证成功率

## 📄 许可证

本项目仅用于学习和研究目的，请遵守相关网站的使用条款。
