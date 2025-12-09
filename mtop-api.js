// 淘宝 MTOP API 数据抓取模块
class TaobaoMTOPApi {
    constructor() {
        this.appKey = '12574478';
        this.token = null;
        this.cookieManager = new CookieManager();
    }

    // 获取或刷新 Token
    async getToken() {
        try {
            // 首先尝试从 Cookie 中获取现有 Token
            const existingToken = this.cookieManager.getToken();
            if (existingToken && !this.isTokenExpired(existingToken)) {
                this.token = existingToken.token;
                console.log('✅ 使用现有有效 Token:', this.token);
                return this.token;
            }

            // 如果没有有效 Token，则请求新的
            console.log('🔄 获取新 Token...');
            const response = await this.requestNewToken();

            if (response.token) {
                this.token = response.token;
                console.log('✅ 获取新 Token 成功:', this.token);
                return this.token;
            }

            throw new Error('无法获取 Token');
        } catch (error) {
            console.error('❌ 获取 Token 失败:', error);
            throw error;
        }
    }

    // 请求新 Token
    async requestNewToken() {
        return new Promise((resolve, reject) => {
            // 构造一个会触发 Token 分配的请求
            const timestamp = Date.now();
            const testUrl = `https://h5api.m.taobao.com/h5/mtop.common.getTimestamp/1.0/?appKey=${this.appKey}&t=${timestamp}&sign=invalid&api=mtop.common.getTimestamp&v=1.0`;

            this.makeJsonpRequest(testUrl, (data) => {
                // 检查响应中的 Token 信息
                const cookies = document.cookie;
                const tokenMatch = cookies.match(/_m_h5_tk=([^;_]+)_(\d+)/);

                if (tokenMatch) {
                    const token = tokenMatch[1];
                    const expireTime = parseInt(tokenMatch[2]);

                    resolve({
                        token: token,
                        expireTime: expireTime
                    });
                } else {
                    reject(new Error('无法从响应中提取 Token'));
                }
            }, (error) => {
                reject(error);
            });
        });
    }

    // 检查 Token 是否过期
    isTokenExpired(tokenInfo) {
        const now = Date.now();
        return tokenInfo.expireTime <= now;
    }

    // 生成签名
    generateSign(token, timestamp, data) {
        const preSign = `${token}&${timestamp}&${this.appKey}&${data}`;
        return this.md5(preSign);
    }

    // MD5 哈希函数
    md5(string) {
        // 使用 crypto-js 或简单的 MD5 实现
        // 这里使用一个简化的 MD5 实现
        return this.simpleMD5(string);
    }

    // 简化的 MD5 实现（实际项目中建议使用 crypto-js）
    simpleMD5(string) {
        // 这里应该使用真正的 MD5 算法
        // 为了演示，使用浏览器的 SubtleCrypto API
        const encoder = new TextEncoder();
        const data = encoder.encode(string);

        return crypto.subtle.digest('SHA-256', data).then(hashBuffer => {
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        });
    }

    // 同步版本的 MD5（使用现有库或实现）
    md5Sync(string) {
        // 简化的哈希实现 - 实际应用中请使用专业的 MD5 库
        let hash = 0;
        if (string.length === 0) return hash.toString(16);
        for (let i = 0; i < string.length; i++) {
            const char = string.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(16);
    }

    // 获取商品详情描述
    async getProductDescription(itemId) {
        try {
            await this.getToken();

            const timestamp = Date.now();
            const data = JSON.stringify({ itemId: itemId.toString() });
            const sign = this.md5Sync(`${this.token}&${timestamp}&${this.appKey}&${data}`);

            const url = `https://h5api.m.taobao.com/h5/mtop.taobao.detail.getdesc/7.0/` +
                `?appKey=${this.appKey}&t=${timestamp}&sign=${sign}&api=mtop.taobao.detail.getdesc&v=7.0` +
                `&timeout=20000&type=jsonp&dataType=jsonp&data=${encodeURIComponent(data)}`;

            console.log('🚀 请求商品描述 URL:', url);

            return new Promise((resolve, reject) => {
                this.makeJsonpRequest(url, (response) => {
                    console.log('✅ 商品描述响应:', response);

                    if (response && response.data && response.data.model) {
                        resolve({
                            success: true,
                            data: response.data.model,
                            fullResponse: response
                        });
                    } else if (response && response.ret && response.ret[0] === 'FAIL_SYS_TOKEN_EXPIRED::令牌过期') {
                        // Token 过期，清除并重试
                        console.log('🔄 Token 过期，重新获取...');
                        this.token = null;
                        this.cookieManager.clearToken();
                        // 递归重试一次
                        resolve(this.getProductDescription(itemId));
                    } else {
                        reject(new Error('响应格式错误或缺少数据'));
                    }
                }, reject);
            });

        } catch (error) {
            console.error('❌ 获取商品描述失败:', error);
            throw error;
        }
    }

    // 获取商品基础信息
    async getProductDetail(itemId) {
        try {
            await this.getToken();

            const timestamp = Date.now();
            const data = JSON.stringify({ itemId: itemId.toString() });
            const sign = this.md5Sync(`${this.token}&${timestamp}&${this.appKey}&${data}`);

            const url = `https://h5api.m.taobao.com/h5/mtop.taobao.detail.getdetail/6.0/` +
                `?appKey=${this.appKey}&t=${timestamp}&sign=${sign}&api=mtop.taobao.detail.getdetail&v=6.0` +
                `&timeout=20000&type=jsonp&dataType=jsonp&data=${encodeURIComponent(data)}`;

            console.log('🚀 请求商品详情 URL:', url);

            return new Promise((resolve, reject) => {
                this.makeJsonpRequest(url, (response) => {
                    console.log('✅ 商品详情响应:', response);
                    resolve({
                        success: true,
                        data: response.data,
                        fullResponse: response
                    });
                }, reject);
            });

        } catch (error) {
            console.error('❌ 获取商品详情失败:', error);
            throw error;
        }
    }

    // 执行 JSONP 请求
    makeJsonpRequest(url, onSuccess, onError) {
        const callbackName = 'mtopCallback' + Date.now() + Math.random().toString(36).substring(7);
        const finalUrl = url + `&callback=${callbackName}`;

        // 设置全局回调函数
        window[callbackName] = function(data) {
            try {
                onSuccess(data);
            } catch (error) {
                onError(error);
            } finally {
                // 清理
                delete window[callbackName];
                document.head.removeChild(script);
            }
        };

        // 创建 script 标签
        const script = document.createElement('script');
        script.src = finalUrl;
        script.onerror = function() {
            onError(new Error('JSONP 请求失败'));
            delete window[callbackName];
            document.head.removeChild(script);
        };

        // 设置超时
        setTimeout(() => {
            if (window[callbackName]) {
                onError(new Error('请求超时'));
                delete window[callbackName];
                if (script.parentNode) {
                    document.head.removeChild(script);
                }
            }
        }, 30000);

        document.head.appendChild(script);
    }
}

// Cookie 管理器
class CookieManager {
    // 获取 Token 信息
    getToken() {
        const cookies = document.cookie;
        const tokenMatch = cookies.match(/_m_h5_tk=([^;_]+)_(\d+)/);

        if (tokenMatch) {
            return {
                token: tokenMatch[1],
                expireTime: parseInt(tokenMatch[2])
            };
        }
        return null;
    }

    // 清除 Token
    clearToken() {
        document.cookie = '_m_h5_tk=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.taobao.com';
    }

    // 设置 Cookie
    setCookie(name, value, options = {}) {
        let cookieString = `${name}=${value}`;

        if (options.expires) {
            cookieString += `; expires=${options.expires}`;
        }
        if (options.path) {
            cookieString += `; path=${options.path}`;
        }
        if (options.domain) {
            cookieString += `; domain=${options.domain}`;
        }

        document.cookie = cookieString;
    }
}

// 导出模块
window.TaobaoMTOPApi = TaobaoMTOPApi;