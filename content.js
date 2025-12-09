// 最强JSONP拦截器 - 支持淘宝和天猫商品页面
(function() {
    'use strict';

    console.log('🚀🚀🚀 淘宝/天猫商品JSONP拦截器启动');

    let skuDataExtracted = false;
    let reportUrl = null;

    // 从存储中获取配置
    function loadConfig() {
        if (typeof chrome !== 'undefined' && chrome.storage) {
            chrome.storage.local.get(['reportUrl'], function(result) {
                if (result.reportUrl) {
                    reportUrl = result.reportUrl;
                    console.log('📋 已加载配置的上报地址:', reportUrl);
                } else {
                    console.log('⚠️ 未配置上报地址，请在插件弹窗中设置');
                }
            });
        }
    }

    // 监听来自popup的配置更新
    if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
            if (message.type === 'CONFIG_UPDATED' && message.reportUrl) {
                reportUrl = message.reportUrl;
                console.log('🔄 配置已更新，新的上报地址:', reportUrl);
                sendResponse({success: true});
                return true; // 保持消息通道开放
            }
            sendResponse({success: false});
        });
    }

    // 初始化加载配置
    loadConfig();

    // 工具函数：提取商品ID
    function getItemId() {
        const url = window.location.href;
        const idMatch = url.match(/[?&]id=([^&]+)/);
        return idMatch ? idMatch[1] : null;
    }

    // 工具函数：处理JSONP响应 - fixjson
    function fixjson(responseTxt) {
        console.log('🔧 处理JSONP响应:', responseTxt.substring(0, 200) + '...');

        responseTxt = responseTxt.trim().replace(/;$/, '');

        if (responseTxt.endsWith(')')) {
            const i = responseTxt.indexOf('(');
            if (i === -1) {
                console.log('❌ 无法找到JSONP回调开始位置');
                return null;
            }
            responseTxt = responseTxt.substring(i + 1, responseTxt.length - 1);
        }

        try {
            const arr = JSON.parse(responseTxt);
            if (arr.ret && arr.ret[0] === "SUCCESS::调用成功") {
                console.log('✅ JSONP响应处理成功');
                return arr.data;
            } else {
                console.log('⚠️ API调用不成功:', arr.ret);
                return null;
            }
        } catch (error) {
            console.log('❌ JSON解析失败:', error);
            return null;
        }
    }

    // 数据上报函数
    function reportData(type, itemId, jsonHtml) {
        if (!reportUrl) {
            console.log('❌ 上报地址未配置，跳过上报');
            return;
        }

        let payload;

        if (type === 'desc') {
            // desc类型：json_html作为JSON对象
            let jsonData;
            try {
                // 如果jsonHtml是字符串，尝试解析为JSON
                jsonData = typeof jsonHtml === 'string' ? JSON.parse(jsonHtml) : jsonHtml;
            } catch (e) {
                console.log('⚠️ desc数据不是有效JSON，使用原始数据');
                jsonData = jsonHtml;
            }

            payload = {
                type: type,
                item_id: itemId,
                json_html: jsonData  // JSON对象
            };
        } else {
            // item类型：json_html作为字符串
            payload = {
                type: type,
                item_id: itemId,
                json_html: jsonHtml  // 字符串
            };
        }

        console.log(`📤 上报${type}数据:`, {
            type: type,
            item_id: itemId,
            json_html_type: typeof payload.json_html,
            json_html_length: typeof payload.json_html === 'string' ? payload.json_html.length : 'JSON对象'
        });

        fetch(reportUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload),
            credentials: 'omit'
        })
        .then(response => {
            console.log(`✅ ${type}数据上报响应:`, response.status);
            return response.text();
        })
        .then(data => {
            console.log(`📥 ${type}数据上报结果:`, data);
        })
        .catch(error => {
            console.log(`❌ ${type}数据上报失败:`, error);
        });
    }

    // 方案1：拦截XMLHttpRequest
    function interceptXMLHttpRequest() {
        console.log('🔐 拦截XMLHttpRequest...');

        const originalXHROpen = XMLHttpRequest.prototype.open;
        const originalXHRSend = XMLHttpRequest.prototype.send;

        XMLHttpRequest.prototype.open = function(method, url, async) {
            this._url = url;
            if (url.includes('getdesc') || url.includes('mtop.taobao.detail')) {
                console.log('🎯 XMLHttpRequest检测到目标请求:', url);
            }
            return originalXHROpen.apply(this, arguments);
        };

        XMLHttpRequest.prototype.send = function(body) {
            if (this._url && (this._url.includes('getdesc') || this._url.includes('mtop.taobao.detail'))) {
                console.log('📤 发送目标请求:', this._url);

                this.addEventListener('load', function() {
                    console.log('📥 收到目标响应:', this.responseText);
                    try {
                        const data = JSON.parse(this.responseText);
                        console.log('🎉🎉🎉 === getdesc API响应数据 ===');
                        console.log(data);

                        if (data && data.data && data.data.model) {
                            console.log('🔍🔍🔍 === 商品描述HTML ===');
                            console.log(data.data.model);
                        }
                    } catch (e) {
                        console.log('响应不是JSON格式');
                    }
                });
            }
            return originalXHRSend.apply(this, arguments);
        };
    }

    // 方案2：拦截fetch
    function interceptFetch() {
        console.log('🌐 拦截fetch...');

        const originalFetch = window.fetch;
        window.fetch = function(url, options) {
            const urlString = url.toString();
            if (urlString.includes('getdesc') || urlString.includes('mtop.taobao.detail')) {
                console.log('🎯 fetch检测到目标请求:', urlString);

                return originalFetch.apply(this, arguments).then(response => {
                    const clonedResponse = response.clone();
                    clonedResponse.text().then(text => {
                        console.log('📥 fetch收到目标响应:', text);
                        try {
                            const data = JSON.parse(text);
                            console.log('🎉🎉🎉 === getdesc API响应数据 (fetch) ===');
                            console.log(data);

                            if (data && data.data && data.data.model) {
                                console.log('🔍🔍🔍 === 商品描述HTML (fetch) ===');
                                console.log(data.data.model);
                            }
                        } catch (e) {
                            console.log('fetch响应不是JSON格式');
                        }
                    });
                    return response;
                });
            }
            return originalFetch.apply(this, arguments);
        };
    }

    // 方案3：监控script标签（JSONP）
    function monitorJSONPScripts() {
        console.log('👁️ 开始监控JSONP script标签...');

        // 检查现有的script标签
        function checkAllScripts() {
            const allScripts = document.querySelectorAll('script[src]');
            const getdescScripts = Array.from(allScripts).filter(script =>
                script.src.includes('getdesc') || script.src.includes('mtop.taobao.detail')
            );

            console.log(`🔍 总共 ${allScripts.length} 个script标签, ${getdescScripts.length} 个包含目标API`);

            getdescScripts.forEach((script, index) => {
                console.log(`📜 目标Script ${index + 1}:`, script.src);

                // 提取回调函数名
                const callbackMatch = script.src.match(/[?&]callback=([^&]+)/);
                if (callbackMatch) {
                    const callbackName = callbackMatch[1];
                    console.log('🔧 发现回调函数名:', callbackName);
                    setupCallbackInterceptor(callbackName, script.src);
                }
            });
        }

    // 方案9：直接请求JSONP URL获取数据（修改为上报）
    function directFetchJSONP(url, callbackName) {
        console.log('🚀 开始直接请求JSONP URL...');
        console.log('🔗 原始URL:', url);

        // 从data参数中提取商品ID
        function extractItemIdFromData(url) {
            try {
                const dataMatch = url.match(/[?&]data=([^&]+)/);
                if (dataMatch) {
                    const dataStr = decodeURIComponent(dataMatch[1]);
                    const dataObj = JSON.parse(dataStr);
                    return dataObj.id;
                }
            } catch (e) {
                console.log('⚠️ 从data参数提取ID失败:', e);
            }
            return null;
        }

        const itemId = extractItemIdFromData(url);
        if (!itemId) {
            console.log('❌ 无法提取商品ID，取消上报');
            return;
        }

        // 移除callback参数，改为直接请求
        const cleanUrl = url.replace(/[?&]callback=[^&]*/, '')
                            .replace(/[?&]type=jsonp/, '')
                            .replace(/[?&]dataType=jsonp/, '');

        console.log('🔗 清理后URL:', cleanUrl);

        // 方法1：直接fetch请求
        fetch(cleanUrl, {
            method: 'GET',
            credentials: 'include',
            headers: {
                'Accept': '*/*',
                'User-Agent': navigator.userAgent,
                'Referer': window.location.href
            }
        })
        .then(response => {
            console.log('✅ fetch响应状态:', response.status);
            return response.text();
        })
        .then(data => {
            console.log('🎉🎉🎉 === 直接请求获取到getdesc数据 ===');
            console.log('📊 原始响应长度:', data.length);

            // 处理响应数据
            const processedData = fixjson(data);

            if (processedData) {
                console.log('✅ getdesc数据处理成功');
                console.log('🔍 处理后的数据:', processedData);

                // 上报处理后的数据（JSON对象）
                reportData('desc', itemId, processedData);
            } else {
                console.log('❌ getdesc数据处理失败，上报原始数据');
                // 如果处理失败，上报原始数据（字符串）
                reportData('desc', itemId, data);
            }
        })
        .catch(error => {
            console.log('❌ fetch请求失败:', error);

            // 方法2：如果fetch失败，尝试使用XMLHttpRequest
            tryXMLHttpRequestForDesc(cleanUrl, callbackName, itemId);
        });
    }

    // 使用XMLHttpRequest的备用方法（用于desc数据）
    function tryXMLHttpRequestForDesc(url, callbackName, itemId) {
        console.log('🔄 尝试XMLHttpRequest获取desc数据...');

        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Accept', 'application/json, text/plain, */*');
        xhr.setRequestHeader('Referer', window.location.href);

        xhr.onload = function() {
            if (xhr.status === 200) {
                console.log('🎉🎉🎉 === XMLHttpRequest获取desc数据成功 ===');
                console.log('📊 响应数据长度:', xhr.responseText.length);

                // 处理响应数据
                const processedData = fixjson(xhr.responseText);

                if (processedData) {
                    console.log('✅ desc数据处理成功');
                    reportData('desc', itemId, processedData);
                } else {
                    console.log('❌ desc数据处理失败，上报原始数据');
                    reportData('desc', itemId, xhr.responseText);
                }

            } else {
                console.log('❌ XMLHttpRequest失败:', xhr.status, xhr.statusText);
            }
        };

        xhr.onerror = function() {
            console.log('❌ XMLHttpRequest错误');
        };

        xhr.send();
    }

    // 深度搜索描述数据
    function deepSearchDescription(data) {
        console.log('🔍 深度搜索描述数据...');

        function search(obj, path = '') {
            if (!obj || typeof obj !== 'object') return;

            Object.keys(obj).forEach(key => {
                const fullPath = path ? `${path}.${key}` : key;
                const value = obj[key];

                if (key.toLowerCase().includes('model') ||
                    key.toLowerCase().includes('desc') ||
                    key.toLowerCase().includes('html') ||
                    key.toLowerCase().includes('content')) {
                    console.log(`🔍 发现描述字段 ${fullPath}:`, value);
                }

                if (typeof value === 'object' && value !== null) {
                    search(value, fullPath);
                }
            });
        }

        search(data);
    }

    // 使用MutationObserver监控新添加的script（更新为直接请求）
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            mutation.addedNodes.forEach(function(node) {
                if (node.tagName === 'SCRIPT' && node.src &&
                    (node.src.includes('getdesc') || node.src.includes('mtop.taobao.detail'))) {
                    console.log('🎯🎯🎯 MutationObserver检测到目标JSONP script!');
                    console.log('Script URL:', node.src);

                    // 提取回调函数名
                    const callbackMatch = node.src.match(/[?&]callback=([^&]+)/);
                    if (callbackMatch) {
                        const callbackName = callbackMatch[1];
                        console.log('🔧 提取到回调函数名:', callbackName);

                        // 新策略：直接请求URL获取数据
                        console.log('🚀 启动直接请求策略...');
                        directFetchJSONP(node.src, callbackName);

                        // 同时保留原有的回调拦截作为备用
                        setupCallbackInterceptor(callbackName, node.src);
                    }
                }
            });
        });
    });

    observer.observe(document, {
        childList: true,
        subtree: true
    });

    // 定期检查
    checkAllScripts();
    setInterval(checkAllScripts, 3000);
    }

    // 方案4：全局变量和回调函数监控
    function monitorGlobalCallbacks() {
        console.log('💪 启动全局变量监控...');

        const knownKeys = new Set(Object.keys(window));

        // 立即检查已存在的全局回调函数
        function checkExistingCallbacks() {
            Object.keys(window).forEach(key => {
                if (typeof window[key] === 'function' &&
                    (key.includes('jsonp') || key.includes('callback') || key.includes('mtop'))) {
                    console.log('🔍 发现现有回调函数:', key);
                    wrapCallbackFunction(key);
                }
            });
        }

        // 包装回调函数
        function wrapCallbackFunction(key) {
            if (!window[key]._wrapped) {
                const originalFn = window[key];
                window[key] = function(...args) {
                    console.log('🎉🎉🎉 全局回调函数被调用:', key);
                    console.log('参数:', args);

                    if (args[0] && typeof args[0] === 'object') {
                        console.log('📊📊📊 === 可能是API响应数据 ===');
                        console.log(args[0]);

                        if (args[0].data && args[0].data.model) {
                            console.log('🔍🔍🔍 找到model字段 - 商品描述:');
                            console.log(args[0].data.model);
                        }
                    }

                    return originalFn.apply(this, args);
                };
                window[key]._wrapped = true;
            }
        }

        // 监控新增的全局变量
        setInterval(function() {
            const currentKeys = Object.keys(window);
            const newKeys = currentKeys.filter(key => !knownKeys.has(key));

            newKeys.forEach(key => {
                knownKeys.add(key);

                if (typeof window[key] === 'function' &&
                    (key.includes('jsonp') || key.includes('callback') || key.includes('mtop') || key.length > 15)) {
                    console.log('🔍 发现新函数:', key);
                    wrapCallbackFunction(key);
                }
            });
        }, 100);

        checkExistingCallbacks();
    }

    // 方案5：页面内直接监控（最强拦截）
    function injectDirectMonitoring() {
        console.log('💉 注入页面内直接监控...');

        const script = document.createElement('script');
        script.textContent = `
            (function() {
                console.log('💉💉💉 页面内直接监控已注入');

                // 拦截 JSONP 回调的通用方法
                const originalSetInterval = window.setInterval;
                const originalSetTimeout = window.setTimeout;

                // 监控所有可能的回调函数注册
                const originalDefineProperty = Object.defineProperty;
                Object.defineProperty = function(obj, prop, descriptor) {
                    if (obj === window && typeof descriptor.value === 'function' &&
                        (prop.includes('jsonp') || prop.includes('callback') || prop.includes('mtop'))) {
                        console.log('🎯 页面内检测到回调函数定义:', prop);

                        const originalCallback = descriptor.value;
                        descriptor.value = function(...args) {
                            console.log('🎯💉 页面内拦截回调调用:', prop);
                            console.log('🎯💉 参数:', args);

                            if (args[0] && typeof args[0] === 'object') {
                                console.log('🎯💉 API响应数据:', args[0]);
                                if (args[0].data && args[0].data.model) {
                                    console.log('🎯💉💉💉 找到商品描述:', args[0].data.model);
                                }
                            }

                            return originalCallback.apply(this, args);
                        };
                    }
                    return originalDefineProperty.call(this, obj, prop, descriptor);
                };

                // 监控 window 对象的属性变化
                let previousKeys = Object.keys(window);
                setInterval(function() {
                    const currentKeys = Object.keys(window);
                    const newKeys = currentKeys.filter(key => !previousKeys.includes(key));

                    newKeys.forEach(key => {
                        if (typeof window[key] === 'function' &&
                            (key.includes('jsonp') || key.includes('callback') ||
                             key.includes('mtop') || key.length > 10)) {

                            console.log('💉 页面内发现新回调:', key);
                            const originalFn = window[key];

                            try {
                                window[key] = function(...args) {
                                    console.log('💉🎉 页面内成功拦截:', key);
                                    console.log('💉🎉 参数:', args);

                                    if (args[0] && typeof args[0] === 'object') {
                                        console.log('💉📊 API数据:', args[0]);
                                        if (args[0].data && args[0].data.model) {
                                            console.log('💉🔍 商品描述:', args[0].data.model);
                                        }

                                        // 深度搜索
                                        function deepSearch(obj, path = '') {
                                            if (obj && typeof obj === 'object') {
                                                Object.keys(obj).forEach(k => {
                                                    const fullPath = path ? path + '.' + k : k;
                                                    if (k.toLowerCase().includes('desc') ||
                                                        k.toLowerCase().includes('model') ||
                                                        k.toLowerCase().includes('html')) {
                                                        console.log('💉🔍 发现描述字段 ' + fullPath + ':', obj[k]);
                                                    }
                                                    if (typeof obj[k] === 'object' && obj[k] !== null) {
                                                        deepSearch(obj[k], fullPath);
                                                    }
                                                });
                                            }
                                        }
                                        deepSearch(args[0]);
                                    }

                                    return originalFn.apply(this, args);
                                };
                            } catch (e) {
                                console.log('💉❌ 包装函数失败:', e);
                            }
                        }
                    });

                    previousKeys = currentKeys;
                }, 50);

                console.log('💉✅ 页面内直接监控设置完成');
            })();
        `;

        (document.head || document.documentElement).prepend(script);
        script.remove();
    }

    // 设置回调拦截器（增强版）
    function setupCallbackInterceptor(callbackName, url) {
        console.log('🔧 设置回调拦截器:', callbackName);

        // 如果函数已存在，先保存原始函数
        const originalCallback = window[callbackName];

        // 强制设置拦截器
        window[callbackName] = function(data) {
            console.log('🎉🎉🎉 === 成功拦截JSONP回调 ===');
            console.log('回调函数名:', callbackName);
            console.log('请求URL:', url);
            console.log('📊📊📊 === 完整响应数据 ===');
            console.log(data);

            if (data && data.data && data.data.model) {
                console.log('🔍🔍🔍 === 商品描述HTML ===');
                console.log(data.data.model);
            }

            // 深度搜索所有可能的字段
            function deepSearch(obj, path = '') {
                if (obj && typeof obj === 'object') {
                    Object.keys(obj).forEach(key => {
                        const fullPath = path ? `${path}.${key}` : key;
                        if (key.toLowerCase().includes('model') ||
                            key.toLowerCase().includes('desc') ||
                            key.toLowerCase().includes('html')) {
                            console.log(`🔍 发现相关字段 ${fullPath}:`, obj[key]);
                        }
                        if (typeof obj[key] === 'object') {
                            deepSearch(obj[key], fullPath);
                        }
                    });
                }
            }

            deepSearch(data);

            // 如果有原始回调，也调用它
            if (originalCallback && typeof originalCallback === 'function') {
                return originalCallback.apply(this, arguments);
            }

            return data;
        };

        // 标记为已包装，防止重复包装
        window[callbackName]._intercepted = true;

        // 定时检查函数是否被覆盖
        const checkInterval = setInterval(() => {
            if (!window[callbackName] || !window[callbackName]._intercepted) {
                console.log('⚠️ 检测到回调函数被覆盖，重新设置:', callbackName);
                clearInterval(checkInterval);
                setupCallbackInterceptor(callbackName, url);
            }
        }, 50);

        // 10秒后停止检查
        setTimeout(() => clearInterval(checkInterval), 10000);

        console.log('✅ 回调拦截器设置完成:', callbackName);
    }

    // 方案6：监控document.createElement和appendChild（捕获瞬时script）
    function interceptScriptCreation() {
        console.log('🔍 拦截script标签创建...');

        // 拦截createElement
        const originalCreateElement = document.createElement;
        document.createElement = function(tagName) {
            const element = originalCreateElement.call(this, tagName);

            if (tagName.toLowerCase() === 'script') {
                console.log('🎯 检测到script元素创建');

                // 监控src属性的设置
                let _src = '';
                Object.defineProperty(element, 'src', {
                    get: function() {
                        return _src;
                    },
                    set: function(value) {
                        _src = value;
                        if (value && (value.includes('getdesc') || value.includes('mtop.taobao.detail'))) {
                            console.log('🎯🎯🎯 发现目标JSONP script src设置!');
                            console.log('📜 Script URL:', value);

                            // 提取回调函数名
                            const callbackMatch = value.match(/[?&]callback=([^&]+)/);
                            if (callbackMatch) {
                                const callbackName = callbackMatch[1];
                                console.log('🔧 即将设置回调拦截器:', callbackName);
                                setupCallbackInterceptor(callbackName, value);
                            }
                        }
                        console.log('📝 Script src 设置为:', value);
                    },
                    configurable: true
                });

                // 监控onload事件
                const originalOnLoad = element.onload;
                element.addEventListener('load', function() {
                    if (this.src && (this.src.includes('getdesc') || this.src.includes('mtop.taobao.detail'))) {
                        console.log('📥 目标JSONP script已加载:', this.src);
                    }
                });

                // 监控onerror事件
                element.addEventListener('error', function() {
                    if (this.src && (this.src.includes('getdesc') || this.src.includes('mtop.taobao.detail'))) {
                        console.log('❌ 目标JSONP script加载错误:', this.src);
                    }
                });
            }

            return element;
        };

        // 拦截appendChild
        const originalAppendChild = Node.prototype.appendChild;
        Node.prototype.appendChild = function(child) {
            if (child.tagName === 'SCRIPT' && child.src &&
                (child.src.includes('getdesc') || child.src.includes('mtop.taobao.detail'))) {
                console.log('🎯🎯🎯 检测到目标script appendChild!');
                console.log('📜 追加的Script URL:', child.src);
            }
            return originalAppendChild.call(this, child);
        };

        // 拦截insertBefore
        const originalInsertBefore = Node.prototype.insertBefore;
        Node.prototype.insertBefore = function(newNode, referenceNode) {
            if (newNode.tagName === 'SCRIPT' && newNode.src &&
                (newNode.src.includes('getdesc') || newNode.src.includes('mtop.taobao.detail'))) {
                console.log('🎯🎯🎯 检测到目标script insertBefore!');
                console.log('📜 插入的Script URL:', newNode.src);
            }
            return originalInsertBefore.call(this, newNode, referenceNode);
        };

        // 拦截removeChild（捕获script删除）
        const originalRemoveChild = Node.prototype.removeChild;
        Node.prototype.removeChild = function(child) {
            if (child.tagName === 'SCRIPT' && child.src &&
                (child.src.includes('getdesc') || child.src.includes('mtop.taobao.detail'))) {
                console.log('🗑️ 检测到目标script被删除:', child.src);
                console.log('📊 删除时间:', new Date().toISOString());
            }
            return originalRemoveChild.call(this, child);
        };
    }

    // 方案7：预设回调拦截器（抢先设置）
    function presetCallbackInterceptors() {
        console.log('⚡ 预设回调拦截器...');

        // 预设常见的mtop回调函数名模式（扩大范围）
        const callbackPatterns = [];

        // mtopjsonp1-20
        for (let i = 1; i <= 20; i++) {
            callbackPatterns.push(`mtopjsonp${i}`);
        }

        // 其他可能的模式
        callbackPatterns.push(...[
            'jsonp_callback', 'callback', 'mtop_callback',
            'taobao_jsonp', 'tb_jsonp', 'h5_callback'
        ]);

        callbackPatterns.forEach(callbackName => {
            if (!window[callbackName]) {
                // 预先设置拦截器
                window[callbackName] = function(data) {
                    console.log('⚡🎉🎉🎉 === 预设拦截器成功拦截 ===');
                    console.log('回调函数名:', callbackName);
                    console.log('📊📊📊 === 完整响应数据 ===');
                    console.log(data);

                    if (data && data.data && data.data.model) {
                        console.log('🔍🔍🔍 === 商品描述HTML ===');
                        console.log(data.data.model);
                    }

                    // 深度搜索
                    function deepSearch(obj, path = '') {
                        if (obj && typeof obj === 'object') {
                            Object.keys(obj).forEach(key => {
                                const fullPath = path ? `${path}.${key}` : key;
                                if (key.toLowerCase().includes('model') ||
                                    key.toLowerCase().includes('desc') ||
                                    key.toLowerCase().includes('html')) {
                                    console.log(`⚡🔍 发现相关字段 ${fullPath}:`, obj[key]);
                                }
                                if (typeof obj[key] === 'object' && obj[key] !== null) {
                                    deepSearch(obj[key], fullPath);
                                }
                            });
                        }
                    }

                    deepSearch(data);
                    return data;
                };
                console.log('⚡ 预设拦截器:', callbackName);
            }
        });

        // 监控window对象的属性设置（更强力的监控）
        const originalDefineProperty = Object.defineProperty;
        Object.defineProperty = function(obj, prop, descriptor) {
            if (obj === window && prop.includes('mtopjsonp')) {
                console.log('⚡🎯 检测到mtopjsonp函数定义:', prop);

                if (typeof descriptor.value === 'function') {
                    const originalCallback = descriptor.value;
                    descriptor.value = function(...args) {
                        console.log('⚡🎉🎉🎉 === defineProperty拦截成功 ===');
                        console.log('⚡回调函数名:', prop);
                        console.log('⚡参数:', args);

                        if (args[0] && typeof args[0] === 'object') {
                            console.log('⚡📊 API响应数据:', args[0]);
                            if (args[0].data && args[0].data.model) {
                                console.log('⚡🔍 商品描述:', args[0].data.model);
                            }
                        }

                        return originalCallback.apply(this, args);
                    };
                }
            }
            return originalDefineProperty.call(this, obj, prop, descriptor);
        };
    }

    // 方案8：极限拦截 - 监控所有函数调用
    function ultimateInterceptor() {
        console.log('💥 启动极限拦截模式...');

        // 重写window对象的属性访问器
        const windowProxy = new Proxy(window, {
            set: function(target, property, value) {
                if (typeof property === 'string' && property.includes('mtopjsonp') && typeof value === 'function') {
                    console.log('💥🎯 Proxy检测到mtopjsonp函数设置:', property);

                    const originalFunction = value;
                    const wrappedFunction = function(...args) {
                        console.log('💥🎉🎉🎉 === Proxy拦截成功 ===');
                        console.log('💥回调函数名:', property);
                        console.log('💥参数:', args);

                        if (args[0] && typeof args[0] === 'object') {
                            console.log('💥📊📊📊 === API响应数据 ===');
                            console.log(args[0]);

                            if (args[0].data && args[0].data.model) {
                                console.log('💥🔍🔍🔍 === 商品描述HTML ===');
                                console.log(args[0].data.model);
                            }

                            // 深度搜索
                            function deepSearch(obj, path = '') {
                                if (obj && typeof obj === 'object') {
                                    Object.keys(obj).forEach(key => {
                                        const fullPath = path ? `${path}.${key}` : key;
                                        if (key.toLowerCase().includes('model') ||
                                            key.toLowerCase().includes('desc') ||
                                            key.toLowerCase().includes('html')) {
                                            console.log(`💥🔍 发现相关字段 ${fullPath}:`, obj[key]);
                                        }
                                        if (typeof obj[key] === 'object' && obj[key] !== null) {
                                            deepSearch(obj[key], fullPath);
                                        }
                                    });
                                }
                            }
                            deepSearch(args[0]);
                        }

                        return originalFunction.apply(this, args);
                    };

                    target[property] = wrappedFunction;
                    return true;
                }

                target[property] = value;
                return true;
            }
        });

        // 拦截eval执行
        const originalEval = window.eval;
        window.eval = function(code) {
            if (typeof code === 'string' && code.includes('mtopjsonp')) {
                console.log('💥 检测到eval中包含mtopjsonp:', code.substring(0, 200));
            }
            return originalEval.apply(this, arguments);
        };

        // 监控所有可能的全局函数调用
        const originalFunction = Function;
        window.Function = function(...args) {
            const func = originalFunction.apply(this, args);
            const funcStr = func.toString();

            if (funcStr.includes('mtopjsonp') || funcStr.includes('getdesc')) {
                console.log('💥 检测到创建包含mtopjsonp的函数');
                console.log('💥 函数内容:', funcStr.substring(0, 300));
            }

            return func;
        };

        console.log('💥 极限拦截模式启动完成');
    }

    // 启动所有监控方案
    console.log('🔧 启动所有拦截方案...');

    // 最优先启动极限拦截
    ultimateInterceptor();

    // 最优先启动预设拦截器
    presetCallbackInterceptors();

    // 立即启动所有拦截方案
    //interceptXMLHttpRequest();
    //interceptFetch();
    monitorJSONPScripts();
    //monitorGlobalCallbacks();
    //injectDirectMonitoring();
    //interceptScriptCreation(); // 新增：监控script标签创建

    // SKU信息提取并上报页面源代码
    function extractSkuInfo() {
        try {
            if (skuDataExtracted) {
                console.log('⏭️ SKU信息已提取，跳过重复提取');
                return;
            }

            const currentUrl = window.location.href;
            if (!currentUrl.includes('https://item.taobao.com/item.htm') &&
                !currentUrl.includes('https://detail.tmall.com/item.htm')) {
                console.log('🚫 当前页面不是淘宝/天猫商品页面，跳过SKU提取');
                console.log('📍 当前URL:', currentUrl);
                return;
            }

            const itemId = getItemId();
            if (!itemId) {
                console.log('❌ 无法提取商品ID，取消SKU上报');
                return;
            }

            console.log('✅ 检测到淘宝/天猫商品页面');
            console.log('🆔 商品ID:', itemId);
            console.log('📄 开始获取页面源代码并上报...');

            // 获取页面源代码
            const htmlSource = document.documentElement.outerHTML;

            console.log('📊 页面源代码长度:', htmlSource.length);

            // 上报页面源代码
            reportData('item', itemId, htmlSource);

            skuDataExtracted = true;

            return null;
        } catch (error) {
            console.error('❌ 提取SKU信息出错:', error);
            return null;
        }
    }

    // 页面加载处理
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            setTimeout(extractSkuInfo, 2000);
        });
    } else {
        setTimeout(extractSkuInfo, 2000);
    }

    window.addEventListener('load', function() {
        setTimeout(extractSkuInfo, 3000);
    });

    console.log('✅ 淘宝/天猫JSONP拦截器初始化完成');

})();
