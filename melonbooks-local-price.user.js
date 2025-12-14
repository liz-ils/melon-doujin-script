// ==UserScript==
// @name         Melonbooks 現地価格表示
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  メロンブックスの価格を同人誌即売会の現地価格（推計）に変換して表示します。右下のボタンでON/OFF切り替えが可能です。
// @author       liz-ils
// @match        https://www.melonbooks.co.jp/*
// @grant        none
// @license      MIT
// ==/UserScript==

/*
 * 【免責事項 / Disclaimer】
 * 本スクリプトは非公式のユーザースクリプトです。株式会社メロンブックスとは一切関係ありません。
 * 表示される「現地価格」は独自の計算式に基づく推計値であり、実際の頒布価格を保証するものではありません。
 * 本スクリプトの使用によって生じたいかなる損害・トラブルについても、製作者は責任を負いません。
 * 自己責任においてご利用ください。
 *
 * 【License】
 * This script is released under the MIT License.
 * http://opensource.org/licenses/mit-license.php
 */

(function() {
    'use strict';

    // ==========================================
    // 設定・スタイル定義
    // ==========================================
    const CSS_STYLES = `
        /* ON時: 現地価格を表示し、元の価格と通貨記号を非表示にする */
        body:not(.mb-mode-original) .mb-orig-view { display: none !important; }
        body:not(.mb-mode-original) .mb-local-view { display: inline !important; }
        body:not(.mb-mode-original) .mb-hide-currency { display: none !important; }

        /* OFF時: 現地価格を非表示にし、元の表示に戻す */
        body.mb-mode-original .mb-local-view { display: none !important; }
        body.mb-mode-original .mb-orig-view { display: inline !important; }
        body.mb-mode-original .mb-hide-currency { display: inline !important; }

        /* 切り替えボタンのデザイン */
        #mb-toggle-btn {
            position: fixed;
            bottom: 20px; right: 20px;
            z-index: 99999;
            padding: 8px 16px;
            background: #2c4faa;
            color: #fff;
            border-radius: 4px;
            cursor: pointer;
            font-size: 13px;
            font-weight: bold;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            user-select: none;
            opacity: 0.9;
            transition: all 0.2s ease;
        }
        #mb-toggle-btn:hover { opacity: 1; transform: translateY(-1px); }
        body.mb-mode-original #mb-toggle-btn { background: #666; }
    `;

    // ==========================================
    // 計算ロジック
    // ==========================================
    /**
     * 店舗価格から現地価格（推計）を計算する
     * 計算式: 店舗価格 ÷ 1.57 → 10円単位切り上げ → 100円単位丸め（50円境界）
     */
    function calculateLocalPrice(price) {
        // 1. 基本計算 (委託倍率で戻して10円単位切り上げ)
        let local = Math.ceil((price / 1.57) / 10) * 10;

        // 2. 100円単位への丸め (下2桁が50円以下なら切り捨て、51円以上なら切り上げ)
        const remainder = local % 100;
        if (remainder > 50) {
            local = local - remainder + 100;
        } else {
            local = local - remainder;
        }

        return local;
    }

    // ==========================================
    // DOM操作・メイン処理
    // ==========================================
    function initUI() {
        // スタイルの適用
        const style = document.createElement('style');
        style.textContent = CSS_STYLES;
        document.head.appendChild(style);

        // 切り替えボタンの設置
        const btn = document.createElement('div');
        btn.id = 'mb-toggle-btn';
        btn.textContent = '現地価格: ON';
        btn.title = 'クリックで通常表示と切り替え';
        btn.onclick = () => {
            const isOriginal = document.body.classList.toggle('mb-mode-original');
            btn.textContent = isOriginal ? '現地価格: OFF' : '現地価格: ON';
        };
        document.body.appendChild(btn);
    }

    function processElements() {
        // 対象セレクタ：一覧(.item-price) と 詳細(.price--value)
        const targets = document.querySelectorAll('.item-price, .price--value');

        targets.forEach(elem => {
            // 処理済みならスキップ
            if (elem.dataset.modified) return;

            // セール品（定価打ち消し線 .org-price がある）は除外
            if (elem.querySelector('.org-price')) {
                elem.dataset.modified = "true"; // 処理済み扱いにして無視
                return;
            }

            // タイムセール品も除外
            if (elem.parentElement?.querySelector('.item-price--timesale')) return;

            // 価格の数値取得
            const priceText = elem.textContent;
            const price = parseInt(priceText.replace(/[^\d]/g, ''), 10);
            if (!price) return;

            // 現地価格の計算
            const localPrice = calculateLocalPrice(price);

            // 詳細ページにある通貨記号(¥)を制御するためのクラス付与
            const currencyElem = elem.parentElement.querySelector('.price--currency');
            if (currencyElem) {
                currencyElem.classList.add('mb-hide-currency');
            }

            // HTML生成
            // mb-local-view: 現地価格（加工後）
            // mb-orig-view:  元のHTML（加工前）
            const originalHTML = elem.innerHTML;
            const localHTML = `
                <span style="font-weight:bold;">¥${localPrice.toLocaleString()}</span>
                <span style="color:#2c4faa; margin-left:4px;">(¥${price.toLocaleString()})</span>
            `;

            // 表示の書き換え
            elem.innerHTML = `
                <span class="mb-local-view">${localHTML}</span>
                <span class="mb-orig-view">${originalHTML}</span>
            `;

            // 処理済みフラグを立てる
            elem.dataset.modified = "true";
        });
    }

    // ==========================================
    // 実行開始
    // ==========================================
    // UI初期化
    initUI();

    // 初回実行
    processElements();

    // 動的な読み込み（無限スクロール等）への対応
    const observer = new MutationObserver(processElements);
    observer.observe(document.body, { childList: true, subtree: true });

})();