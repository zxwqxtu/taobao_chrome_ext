// 后台脚本 - 拦截网络请求
chrome.webRequest.onBeforeRequest.addListener(
    function(details) {
        console.log('检测到淘宝API请求:', details.url);

        // 存储请求信息
        chrome.storage.local.set({
            'lastApiRequest': {
                url: details.url,
                timestamp: Date.now(),
                requestId: details.requestId
            }
        });

        return {};
    },
    {
        urls: [
            "https://h5api.m.taobao.com/h5/mtop.taobao.detail.getdesc/*",
            "https://h5api.m.taobao.com/*mtop.taobao.detail.getdesc*"
        ]
    },
    ["requestBody"]
);

// 监听响应
chrome.webRequest.onCompleted.addListener(
    function(details) {
        console.log('=== 淘宝商品描述API响应 ===');
        console.log('请求URL:', details.url);
        console.log('状态码:', details.statusCode);
        console.log('请求ID:', details.requestId);

        // 尝试获取响应内容（注意：在manifest v3中直接获取响应体比较复杂）
        // 这里我们记录请求信息，实际的响应内容需要在content script中通过其他方式获取

        // 通知content script有新的API响应
        chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    type: 'API_RESPONSE_DETECTED',
                    url: details.url,
                    requestId: details.requestId,
                    statusCode: details.statusCode
                });
            }
        });
    },
    {
        urls: [
            "https://h5api.m.taobao.com/h5/mtop.taobao.detail.getdesc/*",
            "https://h5api.m.taobao.com/*mtop.taobao.detail.getdesc*"
        ]
    }
);

// 监听来自content script的消息
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.type === 'EXTRACT_API_RESPONSE') {
        console.log('收到提取API响应的请求:', request);
        // 这里可以添加额外的处理逻辑
        sendResponse({success: true});
    }
});

console.log('淘宝商品抓取插件后台脚本已启动');