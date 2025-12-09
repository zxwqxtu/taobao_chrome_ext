// 加载已保存的配置
chrome.storage.local.get(['reportUrl'], function(result) {
    if (result.reportUrl) {
        document.getElementById('reportUrl').value = result.reportUrl;
    }
});

// 保存配置
document.getElementById('saveUrl').addEventListener('click', function() {
    const reportUrl = document.getElementById('reportUrl').value.trim();

    if (!reportUrl) {
        alert('请输入有效的上报地址！');
        return;
    }

    // 简单的URL格式验证
    try {
        new URL(reportUrl);
    } catch (e) {
        alert('请输入有效的URL格式！');
        return;
    }

    console.log('准备保存配置:', reportUrl);

    chrome.storage.local.set({reportUrl: reportUrl}, function() {
        if (chrome.runtime.lastError) {
            console.error('保存配置失败:', chrome.runtime.lastError);
            alert('保存配置失败: ' + chrome.runtime.lastError.message);
            return;
        }

        console.log('配置已保存到storage');
        alert('配置已保存！');

        // 通知所有标签页配置已更新
        chrome.tabs.query({}, function(tabs) {
            if (chrome.runtime.lastError) {
                console.error('查询标签页失败:', chrome.runtime.lastError);
                return;
            }

            console.log('找到', tabs.length, '个标签页，开始通知');

            tabs.forEach(tab => {
                if (tab.url && (tab.url.startsWith('https://') || tab.url.startsWith('http://'))) {
                    chrome.tabs.sendMessage(tab.id, {
                        type: 'CONFIG_UPDATED',
                        reportUrl: reportUrl
                    }, function(response) {
                        if (chrome.runtime.lastError) {
                            // 忽略无法连接的标签页（这很正常）
                            console.log('标签页', tab.id, '无法接收消息（正常情况）');
                        } else {
                            console.log('成功通知标签页', tab.id);
                        }
                    });
                }
            });
        });
    });
});

document.getElementById('openConsole').addEventListener('click', function() {
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        chrome.scripting.executeScript({
            target: {tabId: tabs[0].id},
            function: function() {
                console.log('请查看console中的商品信息！');
                console.log('插件正在监听：');
                console.log('1. __ICE_APP_CONTEXT__ 变量（SKU信息）');
                console.log('2. mtop.taobao.detail.getdesc API请求（商品描述）');
            }
        });
    });
});