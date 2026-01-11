document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('sendForm');
    const resultDiv = document.getElementById('result');
    const resultContent = document.getElementById('resultContent');
    const submitBtn = form.querySelector('.submit-btn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoading = submitBtn.querySelector('.btn-loading');

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = new FormData(form);
        const chatId = formData.get('chatId').trim();
        const botToken = formData.get('botToken').trim();
        const message = formData.get('message').trim();
        const count = parseInt(formData.get('count'));

        if (!chatId || !botToken || !message || !count || count < 1) {
            showError('Пожалуйста, заполните все поля корректно');
            return;
        }

        if (count > 100) {
            showError('Максимальное количество сообщений - 100');
            return;
        }

        await sendMessages(chatId, botToken, message, count);
    });

    async function sendMessages(chatId, botToken, message, count) {
        setButtonLoading(true);
        resultContent.innerHTML = '';
        resultDiv.style.display = 'block';

        // Добавляем прогресс бар
        const progressBar = createProgressBar();
        resultContent.appendChild(progressBar.container);

        let successCount = 0;
        let errorCount = 0;
        const results = [];

        for (let i = 1; i <= count; i++) {
            try {
                const result = await sendSingleMessage(chatId, botToken, message, i);
                results.push(result);
                
                if (result.success) {
                    successCount++;
                } else {
                    errorCount++;
                }

                updateProgressBar(progressBar.fill, (i / count) * 100);
                
                // Небольшая задержка между сообщениями чтобы избежать лимитов Telegram
                if (i < count) {
                    await sleep(100);
                }
            } catch (error) {
                results.push({
                    success: false,
                    error: error.message,
                    attempt: i
                });
                errorCount++;
            }
        }

        // Показываем результаты
        progressBar.container.remove();
        displayResults(results, successCount, errorCount);
        setButtonLoading(false);
    }

    async function sendSingleMessage(chatId, botToken, message, attempt) {
        const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
        
        const payload = {
            chat_id: chatId,
            text: message,
            parse_mode: 'HTML'
        };

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (data.ok) {
                return {
                    success: true,
                    messageId: data.result.message_id,
                    attempt: attempt
                };
            } else {
                return {
                    success: false,
                    error: data.description || 'Неизвестная ошибка',
                    errorCode: data.error_code,
                    attempt: attempt
                };
            }
        } catch (error) {
            return {
                success: false,
                error: error.message,
                attempt: attempt
            };
        }
    }

    function createProgressBar() {
        const container = document.createElement('div');
        container.className = 'progress-bar';
        
        const fill = document.createElement('div');
        fill.className = 'progress-fill';
        
        container.appendChild(fill);
        
        return { container, fill };
    }

    function updateProgressBar(fillElement, percentage) {
        fillElement.style.width = percentage + '%';
    }

    function displayResults(results, successCount, errorCount) {
        const summary = document.createElement('div');
        summary.innerHTML = `
            <div style="margin-bottom: 15px; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                <strong>📊 Статистика:</strong><br>
                ✅ Успешно отправлено: ${successCount}<br>
                ❌ Ошибок: ${errorCount}<br>
                📦 Всего попыток: ${results.length}
            </div>
        `;
        resultContent.appendChild(summary);

        // Показываем детальные результаты для последних 10 сообщений
        const recentResults = results.slice(-10);
        
        if (recentResults.length > 0) {
            const detailsTitle = document.createElement('h4');
            detailsTitle.textContent = '📋 Детальные результаты (последние 10):';
            detailsTitle.style.marginTop = '20px';
            detailsTitle.style.marginBottom = '10px';
            resultContent.appendChild(detailsTitle);

            recentResults.forEach(result => {
                const resultItem = document.createElement('div');
                resultItem.className = `result-item ${result.success ? 'success' : 'error'}`;
                
                if (result.success) {
                    resultItem.innerHTML = `✅ Попытка #${result.attempt}: Сообщение успешно отправлено (ID: ${result.messageId})`;
                } else {
                    resultItem.innerHTML = `❌ Попытка #${result.attempt}: Ошибка - ${result.error}`;
                }
                
                resultContent.appendChild(resultItem);
            });
        }

        if (results.length > 10) {
            const moreInfo = document.createElement('p');
            moreInfo.style.marginTop = '10px';
            moreInfo.style.fontStyle = 'italic';
            moreInfo.style.color = '#666';
            moreInfo.textContent = `... и еще ${results.length - 10} результатов`;
            resultContent.appendChild(moreInfo);
        }
    }

    function setButtonLoading(loading) {
        submitBtn.disabled = loading;
        if (loading) {
            btnText.style.display = 'none';
            btnLoading.style.display = 'inline-block';
        } else {
            btnText.style.display = 'inline-block';
            btnLoading.style.display = 'none';
        }
    }

    function showError(message) {
        resultContent.innerHTML = `
            <div class="result-item error">
                ❌ ${message}
            </div>
        `;
        resultDiv.style.display = 'block';
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Валидация формы в реальном времени
    const chatIdInput = document.getElementById('chatId');
    const botTokenInput = document.getElementById('botToken');
    const messageInput = document.getElementById('message');
    const countInput = document.getElementById('count');

    chatIdInput.addEventListener('input', function() {
        const value = this.value.trim();
        if (value && !isValidChatId(value)) {
            this.setCustomValidity('Введите корректный ID чата (число) или имя пользователя (начинается с @)');
        } else {
            this.setCustomValidity('');
        }
    });

    botTokenInput.addEventListener('input', function() {
        const value = this.value.trim();
        if (value && !isValidBotToken(value)) {
            this.setCustomValidity('Токен бота должен быть в формате: 1234567890:ABCdefGHIjklMNOpqrsTUVwxyz');
        } else {
            this.setCustomValidity('');
        }
    });

    function isValidChatId(chatId) {
        // Проверка на числовой ID или имя пользователя с @
        return /^\d+$/.test(chatId) || /^@[a-zA-Z0-9_]{5,32}$/.test(chatId);
    }

    function isValidBotToken(token) {
        // Базовая проверка формата токена
        return /^\d+:[a-zA-Z0-9_-]{35}$/.test(token);
    }
});
