// Seller Fees & Profits Calculator - Complete On-Page Floating Extension Widget

(function () {
    const existingContainer = document.getElementById('seller-calc-overlay-container');
    if (existingContainer && !window.__SELLER_CALC_ACTIVE__) {
        existingContainer.remove();
    }
    window.__SELLER_CALC_ACTIVE__ = true;

    const APP_ICON_URL = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL)
        ? chrome.runtime.getURL('icons/icon48.png')
        : '';

    const PLATFORMS_META = [
        { id: 'ebay', baseName: 'eBay', desc: 'Category-specific final value fee + $0.30' },
        { id: 'amazon', baseName: 'Amazon', desc: 'Category referral fee (+ closing fee for media)' },
        { id: 'etsy', baseName: 'Etsy', desc: '6.5% transaction fee + 3% payment + $0.45 fixed' },
        { id: 'walmart', baseName: 'Walmart', desc: '15% referral fee (8% for electronics), $0.00 fixed' },
        { id: 'poshmark', baseName: 'Poshmark', desc: '20.00% flat sales fee' },
        { id: 'stripe', baseName: 'Direct / Stripe', desc: '2.90% + $0.30 payment fee' }
    ];

    const CATEGORY_RATES = {
        general: {
            ebay: { rate: 0.1325, fixed: 0.30, label: 'eBay (~13.25% + $0.30)' },
            amazon: { rate: 0.15, fixed: 0.00, label: 'Amazon (15%)' },
            etsy: { rate: 0.095, fixed: 0.45, label: 'Etsy (~9.5% + $0.45)' },
            walmart: { rate: 0.15, fixed: 0.00, label: 'Walmart (15%)' },
            poshmark: { rate: 0.20, fixed: 0.00, label: 'Poshmark (20%)' },
            stripe: { rate: 0.029, fixed: 0.30, label: 'Direct / Stripe (2.9% + $0.30)' }
        },
        electronics: {
            ebay: { rate: 0.0935, fixed: 0.30, label: 'eBay (~9.35% + $0.30)' },
            amazon: { rate: 0.08, fixed: 0.00, label: 'Amazon (8%)' },
            etsy: { rate: 0.095, fixed: 0.45, label: 'Etsy (~9.5% + $0.45)' },
            walmart: { rate: 0.08, fixed: 0.00, label: 'Walmart (8%)' },
            poshmark: { rate: 0.20, fixed: 0.00, label: 'Poshmark (20%)' },
            stripe: { rate: 0.029, fixed: 0.30, label: 'Direct / Stripe (2.9% + $0.30)' }
        },
        apparel: {
            ebay: { rate: 0.15, fixed: 0.30, label: 'eBay (15% + $0.30)' },
            amazon: { rate: 0.17, fixed: 0.00, label: 'Amazon (17%)' },
            etsy: { rate: 0.095, fixed: 0.45, label: 'Etsy (~9.5% + $0.45)' },
            walmart: { rate: 0.15, fixed: 0.00, label: 'Walmart (15%)' },
            poshmark: { rate: 0.20, fixed: 0.00, label: 'Poshmark (20%)' },
            stripe: { rate: 0.029, fixed: 0.30, label: 'Direct / Stripe (2.9% + $0.30)' }
        },
        media: {
            ebay: { rate: 0.146, fixed: 0.30, label: 'eBay (14.6% + $0.30)' },
            amazon: { rate: 0.15, fixed: 1.80, label: 'Amazon (15% + $1.80)' },
            etsy: { rate: 0.095, fixed: 0.45, label: 'Etsy (~9.5% + $0.45)' },
            walmart: { rate: 0.15, fixed: 0.00, label: 'Walmart (15%)' },
            poshmark: { rate: 0.20, fixed: 0.00, label: 'Poshmark (20%)' },
            stripe: { rate: 0.029, fixed: 0.30, label: 'Direct / Stripe (2.9% + $0.30)' }
        }
    };

    const STORAGE_KEY = 'seller_calc_enabled_stores';
    const PRO_STORAGE_KEY = 'seller_calc_is_pro';
    const SOURCING_STORAGE_KEY = 'seller_calc_sourcing_list';
    const RATING_STORAGE_KEY = 'seller_calc_rating_state';
    const RATING_URL = 'https://chromewebstore.google.com/detail/seller-fees-profits-calcu/bkdconiccjbpjpddfagejnegpibaclcn/reviews?utm_source=item-share-cb';
    const MAX_SOURCING_ITEMS = 50;

    function isAmazonComSite() {
        const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
        return host === 'amazon.com' || host.endsWith('.amazon.com');
    }

    function isEbayComSite() {
        const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
        return host === 'ebay.com' || host.endsWith('.ebay.com');
    }

    function isPoshmarkSite() {
        const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
        return host === 'poshmark.com' || host.endsWith('.poshmark.com') || host === 'poshmark.ca' || host.endsWith('.poshmark.ca');
    }

    // Poshmark Fee & Profit Calculator Configuration & Engine (2025/2026 US & CA Rates)
    const POSHMARK_REGIONS = {
        posh_us: {
            name: 'Poshmark US (.com)',
            badge: 'Poshmark US',
            symbol: '$',
            flatThreshold: 15,
            flatFee: 2.95,
            rate: 0.20,
            stdShip: 6.49,
            otlShipDiscount: 1.50
        },
        posh_ca: {
            name: 'Poshmark CA (.ca)',
            badge: 'Poshmark CA',
            symbol: 'CA$',
            flatThreshold: 20,
            flatFee: 3.95,
            rate: 0.20,
            stdShip: 13.49,
            otlShipDiscount: 3.50
        }
    };

    function calculatePoshmarkRevFees(params) {
        const region = POSHMARK_REGIONS[params.regionId] || POSHMARK_REGIONS.posh_us;
        const salePrice = Math.max(0, Number(params.salePrice) || 0);
        const cogs = Math.max(0, Number(params.cogs) || 0);
        const otherCost = Math.max(0, Number(params.otherCost) || 0);
        const taxRatePct = Math.max(0, Number(params.taxRatePct) || 0);
        const shipDiscount = Math.max(0, Number(params.shipDiscount) || 0);
        const overweightFee = Math.max(0, Number(params.overweightFee) || 0);
        const promotedSpend = Math.max(0, Number(params.promotedSpend) || 0);

        const poshmarkFee = salePrice > 0
            ? (salePrice < region.flatThreshold ? region.flatFee : salePrice * region.rate)
            : region.flatFee;

        const taxAmount = salePrice * (taxRatePct / 100);
        const effectivePoshFee = salePrice > 0 ? poshmarkFee : 0;
        const totalCostsAndFees = cogs + otherCost + taxAmount + effectivePoshFee + shipDiscount + overweightFee + promotedSpend;
        const netProfit = salePrice - totalCostsAndFees;
        const profitMarginPct = salePrice > 0 ? (netProfit / salePrice) * 100 : 0;
        const roiPct = cogs > 0 ? (netProfit / cogs) * 100 : null;

        // Break-even Sale Price across flat-fee (< threshold) and 20% (>= threshold) tiers
        const fixedExpenses = cogs + otherCost + shipDiscount + overweightFee + promotedSpend;
        const taxDec = taxRatePct / 100;
        let breakEvenPrice = 0;
        const denomLow = 1 - taxDec;
        const denomHigh = 1 - region.rate - taxDec;
        if (denomLow > 0) {
            const beLow = (fixedExpenses + region.flatFee) / denomLow;
            if (beLow < region.flatThreshold) {
                breakEvenPrice = beLow;
            } else if (denomHigh > 0) {
                breakEvenPrice = Math.max(region.flatThreshold, fixedExpenses / denomHigh);
            }
        }

        return {
            region,
            symbol: region.symbol,
            salePrice,
            cogs,
            otherCost,
            taxAmount,
            poshmarkFee,
            effectivePoshFee,
            shipDiscount,
            overweightFee,
            promotedSpend,
            netProfit,
            profitMarginPct,
            roiPct,
            breakEvenPrice
        };
    }

    function isWalmartSite() {
        const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
        return host === 'walmart.com' || host.endsWith('.walmart.com');
    }

    // Walmart Marketplace 2026 Referral & WFS Fee Schedule
    const WALMART_REV_CATEGORIES = [
        { id: 'home_kitchen', name: 'Home, Kitchen, Decor & Garden (15%)', type: 'flat', rate: 0.15 },
        { id: 'apparel', name: 'Apparel & Accessories (5% / 10% / 15%)', type: 'apparel_tiered', isApparel: true },
        { id: 'electronics', name: 'Consumer Electronics (8%)', type: 'flat', rate: 0.08 },
        { id: 'computers', name: 'Personal Computers (6%)', type: 'flat', rate: 0.06 },
        { id: 'camera', name: 'Camera & Photo (8%)', type: 'flat', rate: 0.08 },
        { id: 'electronics_acc', name: 'Electronics Accessories (15% / 8%)', type: 'split', lowRate: 0.15, highRate: 0.08, threshold: 100 },
        { id: 'baby', name: 'Baby Products (8% / 15%)', type: 'split', lowRate: 0.08, highRate: 0.15, threshold: 10 },
        { id: 'beauty_health', name: 'Beauty, Health & Personal Care (8% / 15%)', type: 'split', lowRate: 0.08, highRate: 0.15, threshold: 10 },
        { id: 'grocery', name: 'Grocery & Food (8% / 15%)', type: 'split', lowRate: 0.08, highRate: 0.15, threshold: 15 },
        { id: 'toys', name: 'Toys & Games (15%)', type: 'flat', rate: 0.15 },
        { id: 'sports', name: 'Sports & Outdoors (15%)', type: 'flat', rate: 0.15 },
        { id: 'automotive', name: 'Automotive & Powersports (12%)', type: 'flat', rate: 0.12 },
        { id: 'books_media', name: 'Books, Music & Media (15%)', type: 'flat', rate: 0.15 },
        { id: 'jewelry', name: 'Jewelry & Precious Metals (20% / 5%)', type: 'split', lowRate: 0.20, highRate: 0.05, threshold: 250 },
        { id: 'watches', name: 'Watches (15%)', type: 'flat', rate: 0.15 },
        { id: 'pet', name: 'Pet Supplies (15%)', type: 'flat', rate: 0.15 },
        { id: 'office', name: 'Office Products (15%)', type: 'flat', rate: 0.15 },
        { id: 'industrial', name: 'Industrial & Scientific (12%)', type: 'flat', rate: 0.12 },
        { id: 'video_game_consoles', name: 'Video Game Consoles (8%)', type: 'flat', rate: 0.08 },
        { id: 'video_games', name: 'Video Games & Software (15%)', type: 'flat', rate: 0.15 },
        { id: 'other', name: 'Everything Else (15%)', type: 'flat', rate: 0.15 }
    ];

    function getWalmartRevCategory(catId) {
        return WALMART_REV_CATEGORIES.find(c => c.id === catId) || WALMART_REV_CATEGORIES[0];
    }

    function calculateWalmartReferralFee(totalSalesPrice, catId) {
        if (!totalSalesPrice || totalSalesPrice <= 0) return { referralFee: 0, effectiveRatePct: 0 };
        const cat = getWalmartRevCategory(catId);
        let fee = 0;
        if (cat.type === 'flat') {
            fee = totalSalesPrice * cat.rate;
        } else if (cat.type === 'apparel_tiered') {
            if (totalSalesPrice <= 15) fee = totalSalesPrice * 0.05;
            else if (totalSalesPrice <= 20) fee = totalSalesPrice * 0.10;
            else fee = totalSalesPrice * 0.15;
        } else if (cat.type === 'split') {
            const thresh = cat.threshold || 10;
            fee = totalSalesPrice <= thresh
                ? totalSalesPrice * cat.lowRate
                : (thresh * cat.lowRate) + ((totalSalesPrice - thresh) * cat.highRate);
        }
        fee = Math.round(fee * 100) / 100;
        return {
            referralFee: fee,
            effectiveRatePct: (fee / totalSalesPrice) * 100
        };
    }

    function classifyWalmartWfsSizeAndWeight(lengthIn, widthIn, heightIn, weightLb) {
        const l = Math.max(0.1, Number(lengthIn) || 0);
        const w = Math.max(0.1, Number(widthIn) || 0);
        const h = Math.max(0.1, Number(heightIn) || 0);
        const unitWt = Math.max(0.05, Number(weightLb) || 0);

        const sorted = [l, w, h].sort((a, b) => b - a);
        const longest = sorted[0];
        const median = sorted[1];
        const shortest = sorted[2];
        const girthPlusLength = longest + 2 * (median + shortest);
        const cubicFeet = (l * w * h) / 1728;
        const dimWeightLb = (l * w * h) / 139;

        // Walmart WFS rule: items under 1 lb skip dimensional weight; add 0.25 lb packaging and round up
        const baseWeight = unitWt < 1 ? unitWt : Math.max(unitWt, dimWeightLb);
        const shippingWeightLb = Math.max(1, Math.ceil(baseWeight + 0.25));

        let sizeTier = 'Standard';
        let oversizeSurcharge = 0;
        if (longest > 48 || shippingWeightLb > 50 || girthPlusLength > 130) {
            sizeTier = 'Oversize 2';
            oversizeSurcharge = 20.00;
        } else if (longest > 25 || median > 18 || shortest > 14 || shippingWeightLb > 20) {
            sizeTier = 'Oversize 1';
            oversizeSurcharge = 3.00;
        }

        return {
            sizeTier,
            oversizeSurcharge,
            shippingWeightLb,
            cubicFeet
        };
    }

    function estimateWalmartWfsFee(wfsInfo, sellingPrice, options) {
        const wt = wfsInfo.shippingWeightLb;
        let base = 0;
        if (wt <= 1) base = 3.45;
        else if (wt === 2) base = 4.95;
        else if (wt === 3) base = 5.45;
        else base = 5.75 + ((wt - 4) * 0.40);

        const price = Number(sellingPrice) || 0;
        const lowPriceSurcharge = (price > 0 && price < 10) ? 1.00 : 0;
        const apparelSurcharge = (options && options.isApparel) ? 0.50 : 0;
        const hazmatSurcharge = (options && options.isHazmat) ? 0.50 : 0;
        const oversizeSurcharge = wfsInfo.oversizeSurcharge || 0;

        return Math.round((base + lowPriceSurcharge + apparelSurcharge + hazmatSurcharge + oversizeSurcharge) * 100) / 100;
    }

    function estimateWalmartWfsStorage(wfsInfo, monthsInStorage, isQ4Peak) {
        const months = Math.max(0, Number(monthsInStorage) || 0);
        const ratePerCuFt = isQ4Peak ? 2.25 : 0.75;
        return Math.round((wfsInfo.cubicFeet * ratePerCuFt * months) * 100) / 100;
    }

    function detectWalmartRevCategory(title, extraText) {
        const text = `${title || ''} ${extraText || ''}`.toLowerCase();
        if (/\b(playstation|ps5|ps4|xbox\s*(?:series|one)|nintendo\s*switch|game\s*console)\b/i.test(text) && !/\b(controller|case|cable|game)\b/i.test(text)) {
            return 'video_game_consoles';
        }
        if (/\b(video\s*games|ps5\s*game|xbox\s*game|switch\s*game)\b/i.test(text)) return 'video_games';
        if (/\b(laptop|macbook|chromebook|desktop\s*pc|personal\s*computer|tablet|ipad)\b/i.test(text)) return 'computers';
        if (/\b(camera|dslr|mirrorless|camcorder|gopro|lens)\b/i.test(text)) return 'camera';
        if (/\b(tv|television|smartphone|iphone|galaxy|headphone|earbud|speaker|soundbar|router|electronics)\b/i.test(text)) return 'electronics';
        if (/\b(charger|cable|case|adapter|screen\s*protector|usb|mount)\b/i.test(text)) return 'electronics_acc';
        if (/\b(clothing|shirt|hoodie|jacket|jeans|dress|pants|sweater|apparel|socks|leggings|shoes|sneakers)\b/i.test(text)) return 'apparel';
        if (/\b(baby|diaper|stroller|pacifier|infant|toddler)\b/i.test(text)) return 'baby';
        if (/\b(beauty|skincare|shampoo|makeup|cosmetics|vitamin|supplement|health|personal\s*care|lotion|serum)\b/i.test(text)) return 'beauty_health';
        if (/\b(grocery|food|coffee|tea|snack|chocolate|protein|beverage)\b/i.test(text)) return 'grocery';
        if (/\b(toys|lego|board\s*game|puzzle|doll|plush|action\s*figure)\b/i.test(text)) return 'toys';
        if (/\b(sports|fitness|camping|hiking|golf|yoga|bike|outdoors|dumbbells)\b/i.test(text)) return 'sports';
        if (/\b(automotive|car|tire|motor\s*oil|dash\s*cam)\b/i.test(text)) return 'automotive';
        if (/\b(book|books|hardcover|paperback|novel|dvd|blu-ray|vinyl)\b/i.test(text)) return 'books_media';
        if (/\b(jewelry|necklace|bracelet|earring|ring\s*gold|sterling\s*silver)\b/i.test(text)) return 'jewelry';
        if (/\b(wristwatch|watch)\b/i.test(text)) return 'watches';
        if (/\b(pet|dog|cat|kibble|treats|leash)\b/i.test(text)) return 'pet';
        if (/\b(office|printer\s*paper|pen|notebook|binder)\b/i.test(text)) return 'office';
        return 'home_kitchen';
    }

    function scrapeWalmartRevSpecs() {
        let length = 8, width = 6, height = 4, dimUnit = 'in';
        let weight = 0.8, weightUnit = 'lb';
        let foundDims = false;
        let foundWeight = false;

        const specRows = document.querySelectorAll('[data-testid="product-specifications"] tr, #item-specifications tr, table tr, [data-testid="specification-row"]');
        for (const row of specRows) {
            const text = (row.textContent || '').replace(/\s+/g, ' ').trim();
            const lower = text.toLowerCase();

            if (!foundDims && (lower.includes('assembled product dimensions') || lower.includes('package dimensions') || lower.includes('dimensions'))) {
                const m = text.match(/([0-9]+(?:\.[0-9]+)?)\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*(inches|inch|in|cm)?/i);
                if (m) {
                    length = parseFloat(m[1]) || length;
                    width = parseFloat(m[2]) || width;
                    height = parseFloat(m[3]) || height;
                    dimUnit = (m[4] || '').toLowerCase().startsWith('cm') ? 'cm' : 'in';
                    foundDims = true;
                }
            }
            if (!foundWeight && (lower.includes('assembled product weight') || lower.includes('item weight') || lower.includes('shipping weight') || lower.includes('weight'))) {
                const w = text.match(/([0-9]+(?:\.[0-9]+)?)\s*(pounds|pound|lbs|lb|ounces|ounce|oz|kilograms|kg)\b/i);
                if (w) {
                    const val = parseFloat(w[1]);
                    const u = w[2].toLowerCase();
                    if (!isNaN(val) && val > 0) {
                        weight = val;
                        weightUnit = u.startsWith('oz') || u.startsWith('ounc') ? 'oz' : (u.startsWith('kg') || u.startsWith('kilo') ? 'kg' : 'lb');
                        foundWeight = true;
                    }
                }
            }
            if (foundDims && foundWeight) break;
        }
        return { length, width, height, dimUnit, weight, weightUnit, foundDims, foundWeight };
    }

    function isEtsySite() {
        const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
        return host === 'etsy.com' || host.endsWith('.etsy.com');
    }

    // Etsy 2026 Seller Fee Schedule (by Seller Country)
    const ETSY_COUNTRIES = {
        us: { name: 'United States', symbol: '$', listingFee: 0.20, txRate: 0.065, procRate: 0.03, procFixed: 0.25, regRate: 0 },
        uk: { name: 'United Kingdom', symbol: '£', listingFee: 0.16, txRate: 0.065, procRate: 0.04, procFixed: 0.20, regRate: 0.0048 },
        ca: { name: 'Canada', symbol: 'CA$', listingFee: 0.27, txRate: 0.065, procRate: 0.03, procFixed: 0.25, regRate: 0.005 },
        au: { name: 'Australia', symbol: 'A$', listingFee: 0.30, txRate: 0.065, procRate: 0.03, procFixed: 0.25, regRate: 0 }
    };

    function calculateEtsyRevFees(params) {
        const country = ETSY_COUNTRIES[params.countryId] || ETSY_COUNTRIES.us;
        const salePrice = Math.max(0, Number(params.salePrice) || 0);
        const shipCharged = Math.max(0, Number(params.shipCharged) || 0);
        const discountVal = Math.max(0, Number(params.discountVal) || 0);
        const discountType = params.discountType === 'pct' ? 'pct' : 'amt';

        const itemCost = Math.max(0, Number(params.itemCost) || 0);
        const shipCost = Math.max(0, Number(params.shipCost) || 0);
        const otherCost = Math.max(0, Number(params.otherCost) || 0);
        const etsyAdSpend = Math.max(0, Number(params.etsyAdSpend) || 0);
        const salesTax = Math.max(0, Number(params.salesTax) || 0);
        const offsiteRate = Math.max(0, Number(params.offsiteRate) || 0);

        const discountAmt = discountType === 'pct'
            ? salePrice * (Math.min(100, discountVal) / 100)
            : Math.min(salePrice, discountVal);
        const discountedSale = Math.max(0, salePrice - discountAmt);
        const orderRevenue = discountedSale + shipCharged;

        const listingFee = orderRevenue > 0 ? country.listingFee : 0;
        const transactionFee = orderRevenue * country.txRate;
        const processingBase = orderRevenue + (orderRevenue > 0 ? salesTax : 0);
        const paymentProcessingFee = orderRevenue > 0 ? (processingBase * country.procRate) + country.procFixed : 0;
        const regulatoryFee = orderRevenue * country.regRate;
        // Etsy Offsite Ads fee is capped at $100 per order
        const offsiteAdsFee = orderRevenue > 0 ? Math.min(100, orderRevenue * offsiteRate) : 0;

        const totalEtsyFees = listingFee + transactionFee + paymentProcessingFee + regulatoryFee + offsiteAdsFee;
        const yourCosts = itemCost + shipCost + otherCost + etsyAdSpend;
        const netProfit = orderRevenue - yourCosts - totalEtsyFees;
        const marginPct = orderRevenue > 0 ? (netProfit / orderRevenue) * 100 : 0;
        const feePctOfSale = orderRevenue > 0 ? (totalEtsyFees / orderRevenue) * 100 : 0;
        const roiPct = itemCost > 0 ? (netProfit / itemCost) * 100 : null;

        // Break-even total order revenue (simplified for un-capped region)
        const totalVarRate = country.txRate + country.procRate + country.regRate + offsiteRate;
        const fixedCostsAndFees = yourCosts + country.listingFee + country.procFixed + (salesTax * country.procRate);
        const denom = 1 - totalVarRate;
        const breakEvenRevenue = denom > 0 ? Math.max(0, fixedCostsAndFees / denom) : 0;

        return {
            country,
            symbol: country.symbol,
            discountAmt,
            orderRevenue,
            listingFee,
            transactionFee,
            paymentProcessingFee,
            regulatoryFee,
            offsiteAdsFee,
            totalEtsyFees,
            feePctOfSale,
            yourCosts,
            netProfit,
            marginPct,
            roiPct,
            breakEvenRevenue
        };
    }

    // eBay Fee & Profit Calculator Configuration & Engine (2025/2026 US & Global Rates)
    const EBAY_SITES = {
        ebay_us: { name: 'eBay.com (US)', symbol: '$', perOrderLow: 0.30, perOrderHigh: 0.40, perOrderThresh: 10, intlRate: 0.0165 },
        ebay_ca: { name: 'eBay.ca (CA)', symbol: 'CA$', perOrderLow: 0.30, perOrderHigh: 0.40, perOrderThresh: 10, intlRate: 0.0165 },
        ebay_uk: { name: 'eBay.co.uk (UK)', symbol: '£', perOrderLow: 0.30, perOrderHigh: 0.30, perOrderThresh: 10, intlRate: 0.0165 },
        ebay_au: { name: 'eBay.com.au (AU)', symbol: 'A$', perOrderLow: 0.30, perOrderHigh: 0.40, perOrderThresh: 10, intlRate: 0.0165 }
    };

    const EBAY_REV_CATEGORIES = [
        { id: 'most', name: 'Most categories (13.6% / Store 12.7%)', stdRate: 0.136, storeRate: 0.127, overRate: 0.0235, cap: 7500 },
        { id: 'books_media', name: 'Books, Movies & Music (15.3% / Store 14.95%)', stdRate: 0.153, storeRate: 0.1495, overRate: 0.0235, cap: 7500 },
        { id: 'electronics', name: 'Consumer Electronics & Cameras (13.6% / Store 9.35%)', stdRate: 0.136, storeRate: 0.0935, overRate: 0.0235, cap: 7500 },
        { id: 'computers', name: 'Computers & Tablets (13.6% / Store 9.35%)', stdRate: 0.136, storeRate: 0.0935, overRate: 0.0235, cap: 7500 },
        { id: 'clothing', name: 'Clothing, Shoes & Accessories (13.6% / Store 12.7%)', stdRate: 0.136, storeRate: 0.127, overRate: 0.0235, cap: 7500 },
        { id: 'athletic_shoes_150', name: 'Athletic Shoes $150+ (8% / Store 7%)', stdRate: 0.08, storeRate: 0.07, overRate: 0.0235, cap: 7500 },
        { id: 'trading_cards', name: 'Trading Cards (13.25% / Store 12.35%)', stdRate: 0.1325, storeRate: 0.1235, overRate: 0.0235, cap: 7500 },
        { id: 'guitars_basses', name: 'Guitars & Basses (6.7% / Store 6.35%)', stdRate: 0.067, storeRate: 0.0635, overRate: 0.0235, cap: 7500 },
        { id: 'jewelry_watches', name: 'Jewelry & Watches (15% / Store 13%)', stdRate: 0.15, storeRate: 0.13, overRate: 0.09, cap: 5000 },
        { id: 'coins_bullion', name: 'Coins & Paper Money (13.25% / Store 7.35%)', stdRate: 0.1325, storeRate: 0.0735, overRate: 0.0235, cap: 7500 },
        { id: 'heavy_equipment', name: 'Heavy Equipment (3% / Store 2.5%)', stdRate: 0.03, storeRate: 0.025, overRate: 0.005, cap: 15000 }
    ];

    function detectEbayRevCategory(title, extraText, price) {
        const text = `${title || ''} ${extraText || ''}`.toLowerCase();
        if (/\b(guitar|guitars|bass\s*guitar|fender\s*(?:stratocaster|telecaster|jazzmaster)|gibson\s*les\s*paul)\b/i.test(text)) {
            return 'guitars_basses';
        }
        if (/\b(trading\s*card|sports\s*card|pokemon\s*card|psa\s*\d+|bgs\s*\d+|magic\s*the\s*gathering|yu-gi-oh|topps|panini)\b/i.test(text)) {
            return 'trading_cards';
        }
        if (/\b(books|magazines|hardcover|paperback|dvd|blu-ray|movies\s*&\s*tv|audio\s*cd)\b/i.test(text) && !/\bvinyl\b/i.test(text)) {
            return 'books_media';
        }
        if (/\b(laptop|macbook|chromebook|desktop|tablet|ipad|computer|monitor|gpu|cpu|motherboard|networking)\b/i.test(text)) {
            return 'computers';
        }
        if (/\b(electronics|camera|dslr|headphone|earbud|speaker|tv|playstation|ps5|xbox|nintendo|iphone|smartphone)\b/i.test(text)) {
            return 'electronics';
        }
        if ((Number(price) || 0) >= 150 && /\b(sneaker|sneakers|athletic\s*shoes|jordan|yeezy|nike\s*dunk|running\s*shoes)\b/i.test(text)) {
            return 'athletic_shoes_150';
        }
        if (/\b(jewelry|necklace|bracelet|ring|earring|wristwatch|watch|rolex|omega|seiko)\b/i.test(text)) {
            return 'jewelry_watches';
        }
        if (/\b(coins|bullion|silver\s*bar|gold\s*coin|paper\s*money|morgan\s*dollar)\b/i.test(text)) {
            return 'coins_bullion';
        }
        if (/\b(clothing|shirt|jacket|jeans|dress|shoes|boots|handbag|purse|apparel)\b/i.test(text)) {
            return 'clothing';
        }
        return 'most';
    }

    function calculateEbayRevFees(params) {
        const site = EBAY_SITES[params.siteId] || EBAY_SITES.ebay_us;
        const cat = EBAY_REV_CATEGORIES.find(c => c.id === params.categoryId) || EBAY_REV_CATEGORIES[0];
        const isStore = params.sellerType === 'store';
        const baseRate = isStore ? cat.storeRate : cat.stdRate;
        const cap = cat.cap || 7500;

        const itemPrice = Math.max(0, Number(params.itemPrice) || 0);
        const shipPrice = Math.max(0, Number(params.shipPrice) || 0);
        const itemCost = Math.max(0, Number(params.itemCost) || 0);
        const shipCost = Math.max(0, Number(params.shipCost) || 0);
        const otherCost = Math.max(0, Number(params.otherCost) || 0);
        const salesTax = Math.max(0, Number(params.salesTax) || 0);
        const promotedPct = Math.max(0, Number(params.promotedPct) || 0);

        const totalSale = itemPrice + shipPrice;
        const feeBase = totalSale + salesTax;

        let fvf = feeBase <= cap
            ? feeBase * baseRate
            : (cap * baseRate) + ((feeBase - cap) * cat.overRate);
        if (params.topRatedPlus) {
            fvf *= 0.90;
        }

        const perOrderFee = totalSale > 0
            ? (totalSale <= site.perOrderThresh ? site.perOrderLow : site.perOrderHigh)
            : 0;

        const intlRate = params.buyerLocation === 'intl' ? site.intlRate : 0;
        const intlFee = feeBase * intlRate;
        const promotedFee = feeBase * (promotedPct / 100);

        const totalFees = fvf + perOrderFee + intlFee + promotedFee;
        const expenses = itemCost + shipCost + otherCost;
        const profit = totalSale - expenses - totalFees;
        const marginPct = totalSale > 0 ? (profit / totalSale) * 100 : 0;
        const feePctOfSale = totalSale > 0 ? (totalFees / totalSale) * 100 : 0;
        const roiPct = itemCost > 0 ? (profit / itemCost) * 100 : null;

        // Break-even item price (assuming buyer shipping price, expenses, tax, and fee rates stay fixed)
        const effFvfRate = baseRate * (params.topRatedPlus ? 0.90 : 1);
        const effTotalRate = effFvfRate + intlRate + (promotedPct / 100);
        const denom = 1 - effTotalRate;
        let breakEvenPrice = 0;
        if (denom > 0) {
            let candidate = (expenses + site.perOrderHigh + (salesTax * effTotalRate) - (shipPrice * denom)) / denom;
            if (candidate + shipPrice <= site.perOrderThresh) {
                candidate = (expenses + site.perOrderLow + (salesTax * effTotalRate) - (shipPrice * denom)) / denom;
            }
            breakEvenPrice = Math.max(0, candidate);
        }

        return {
            symbol: site.symbol,
            totalSale,
            feeBase,
            fvf,
            effFvfPct: feeBase > 0 ? (fvf / feeBase) * 100 : baseRate * (params.topRatedPlus ? 90 : 100),
            perOrderFee,
            intlFee,
            promotedFee,
            totalFees,
            feePctOfSale,
            expenses,
            profit,
            marginPct,
            roiPct,
            breakEvenPrice
        };
    }

    // Official Amazon US Revenue Calculator Categories & Fee Rules
    const AMAZON_REV_CATEGORIES = [
        { id: 'home_kitchen', name: 'Home & Kitchen', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'appliances_small', name: 'Kitchen & Small Appliances', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'appliances_full', name: 'Full-Size Appliances', type: 'flat', rate: 0.08, minFee: 0.30, vcf: 0 },
        { id: 'electronics', name: 'Consumer Electronics', type: 'flat', rate: 0.08, minFee: 0.30, vcf: 0 },
        { id: 'computers', name: 'Computers', type: 'flat', rate: 0.08, minFee: 0.30, vcf: 0 },
        { id: 'electronics_acc', name: 'Electronics & PC Accessories', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'video_game_consoles', name: 'Video Game Consoles', type: 'flat', rate: 0.08, minFee: 0.00, vcf: 1.80 },
        { id: 'video_games', name: 'Video Games & Software', type: 'flat', rate: 0.15, minFee: 0.00, vcf: 1.80 },
        { id: 'books', name: 'Books', type: 'flat', rate: 0.15, minFee: 0.00, vcf: 1.80 },
        { id: 'music_dvd', name: 'Music, DVD & Blu-ray', type: 'flat', rate: 0.15, minFee: 0.00, vcf: 1.80 },
        { id: 'apparel', name: 'Clothing & Accessories', type: 'apparel_tiered', minFee: 0.30, vcf: 0 },
        { id: 'shoes_bags', name: 'Shoes, Handbags & Sunglasses', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'beauty_health', name: 'Beauty, Health & Personal Care', type: 'split_10', lowRate: 0.08, highRate: 0.15, threshold: 10, minFee: 0.30, vcf: 0 },
        { id: 'baby', name: 'Baby Products', type: 'split_10', lowRate: 0.08, highRate: 0.15, threshold: 10, minFee: 0.30, vcf: 0 },
        { id: 'grocery', name: 'Grocery & Gourmet Food', type: 'split_15', lowRate: 0.08, highRate: 0.15, threshold: 15, minFee: 0.00, vcf: 0 },
        { id: 'toys', name: 'Toys & Games', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'sports', name: 'Sports & Outdoors', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'pet', name: 'Pet Supplies', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'office', name: 'Office Products', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'tools', name: 'Tools & Home Improvement', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 },
        { id: 'automotive', name: 'Automotive & Powersports', type: 'flat', rate: 0.12, minFee: 0.30, vcf: 0 },
        { id: 'industrial', name: 'Industrial & Scientific', type: 'flat', rate: 0.12, minFee: 0.30, vcf: 0 },
        { id: 'jewelry', name: 'Jewelry', type: 'tiered_jewelry', minFee: 0.30, vcf: 0 },
        { id: 'watches', name: 'Watches', type: 'tiered_watches', minFee: 0.30, vcf: 0 },
        { id: 'amazon_device_acc', name: 'Amazon Device Accessories', type: 'flat', rate: 0.45, minFee: 0.30, vcf: 0 },
        { id: 'other', name: 'Everything Else', type: 'flat', rate: 0.15, minFee: 0.30, vcf: 0 }
    ];

    function getAmazonRevCategory(catId) {
        return AMAZON_REV_CATEGORIES.find(c => c.id === catId) || AMAZON_REV_CATEGORIES[0];
    }

    function calculateAmazonReferralFee(salesPrice, catId) {
        if (!salesPrice || salesPrice <= 0) return { referralFee: 0, effectiveRatePct: 0, vcf: 0 };
        const cat = getAmazonRevCategory(catId);
        let fee = 0;

        if (cat.type === 'flat') {
            fee = salesPrice * cat.rate;
        } else if (cat.type === 'apparel_tiered') {
            if (salesPrice <= 15) fee = salesPrice * 0.05;
            else if (salesPrice <= 20) fee = salesPrice * 0.10;
            else fee = salesPrice * 0.17;
        } else if (cat.type === 'split_10' || cat.type === 'split_15') {
            const thresh = cat.threshold || 10;
            if (salesPrice <= thresh) {
                fee = salesPrice * cat.lowRate;
            } else {
                fee = (thresh * cat.lowRate) + ((salesPrice - thresh) * cat.highRate);
            }
        } else if (cat.type === 'tiered_jewelry') {
            fee = salesPrice <= 250
                ? salesPrice * 0.20
                : (250 * 0.20) + ((salesPrice - 250) * 0.05);
        } else if (cat.type === 'tiered_watches') {
            fee = salesPrice <= 1500
                ? salesPrice * 0.16
                : (1500 * 0.16) + ((salesPrice - 1500) * 0.03);
        }

        if (cat.minFee && fee < cat.minFee) {
            fee = cat.minFee;
        }
        fee = Math.round(fee * 100) / 100;
        const effectiveRatePct = salesPrice > 0 ? (fee / salesPrice) * 100 : 0;
        return { referralFee: fee, effectiveRatePct, vcf: cat.vcf || 0 };
    }

    function classifyAmazonSizeTier(lengthIn, widthIn, heightIn, weightLb) {
        const l = Math.max(0.1, Number(lengthIn) || 0);
        const w = Math.max(0.1, Number(widthIn) || 0);
        const h = Math.max(0.1, Number(heightIn) || 0);
        const wtLb = Math.max(0.05, Number(weightLb) || 0);
        const wtOz = wtLb * 16;

        const sorted = [l, w, h].sort((a, b) => b - a);
        const longest = sorted[0];
        const median = sorted[1];
        const shortest = sorted[2];
        const girthPlusLength = longest + 2 * (median + shortest);
        const cubicFeet = (l * w * h) / 1728;
        const dimWeightLb = (l * w * h) / 139;
        const maxWeightLb = Math.max(wtLb, dimWeightLb);

        if (wtOz <= 15 && longest <= 15 && median <= 12 && shortest <= 0.75) {
            return {
                tierId: 'small_standard',
                tierLabel: 'Small Standard',
                isOversize: false,
                shippingWeightLb: wtLb,
                shippingWeightOz: wtOz,
                cubicFeet
            };
        }
        if (maxWeightLb <= 20 && longest <= 18 && median <= 14 && shortest <= 8) {
            return {
                tierId: 'large_standard',
                tierLabel: 'Large Standard',
                isOversize: false,
                shippingWeightLb: maxWeightLb,
                shippingWeightOz: maxWeightLb * 16,
                cubicFeet
            };
        }
        if (maxWeightLb <= 50 && longest <= 60 && median <= 30 && girthPlusLength <= 130) {
            return {
                tierId: 'small_oversize',
                tierLabel: 'Small Oversize',
                isOversize: true,
                shippingWeightLb: maxWeightLb,
                shippingWeightOz: maxWeightLb * 16,
                cubicFeet
            };
        }
        if (maxWeightLb <= 150 && longest <= 108 && girthPlusLength <= 130) {
            return {
                tierId: 'medium_oversize',
                tierLabel: 'Medium Oversize',
                isOversize: true,
                shippingWeightLb: maxWeightLb,
                shippingWeightOz: maxWeightLb * 16,
                cubicFeet
            };
        }
        if (maxWeightLb <= 150 && longest <= 108 && girthPlusLength <= 165) {
            return {
                tierId: 'large_oversize',
                tierLabel: 'Large Oversize',
                isOversize: true,
                shippingWeightLb: maxWeightLb,
                shippingWeightOz: maxWeightLb * 16,
                cubicFeet
            };
        }
        return {
            tierId: 'special_oversize',
            tierLabel: 'Special Oversize',
            isOversize: true,
            shippingWeightLb: maxWeightLb,
            shippingWeightOz: maxWeightLb * 16,
            cubicFeet
        };
    }

    function estimateAmazonFbaFee(sizeInfo, itemPrice, season) {
        const price = Number(itemPrice) || 0;
        const oz = sizeInfo.shippingWeightOz;
        const lb = sizeInfo.shippingWeightLb;
        const isPeak = season === 'oct_dec';
        const isApparel = false;
        let base = 0;

        if (sizeInfo.tierId === 'small_standard') {
            if (oz <= 2) base = 3.40;
            else if (oz <= 4) base = 3.43;
            else if (oz <= 6) base = 3.48;
            else if (oz <= 8) base = 3.55;
            else if (oz <= 10) base = 3.72;
            else if (oz <= 12) base = 3.90;
            else if (oz <= 14) base = 4.12;
            else base = 4.35;

            if (price > 0 && price < 10) base = Math.max(2.29, base - 0.77);
            else if (price >= 50) base += 0.51;
            if (isPeak) base += 0.25;
        } else if (sizeInfo.tierId === 'large_standard') {
            if (oz <= 4) base = 3.73;
            else if (oz <= 8) base = 3.94;
            else if (oz <= 12) base = 4.17;
            else if (oz <= 16) base = 4.37;
            else if (lb <= 1.25) base = 4.82;
            else if (lb <= 1.5) base = 5.20;
            else if (lb <= 1.75) base = 5.35;
            else if (lb <= 2.0) base = 5.49;
            else if (lb <= 2.25) base = 5.65;
            else if (lb <= 2.5) base = 5.83;
            else if (lb <= 2.75) base = 5.99;
            else if (lb <= 3.0) base = 6.18;
            else {
                const extraHalfLbs = Math.ceil((lb - 3.0) / 0.5);
                base = 6.68 + (extraHalfLbs * 0.16);
            }

            if (price > 0 && price < 10) base = Math.max(2.60, base - 0.77);
            else if (price >= 50) base += 0.31;
            if (isPeak) base += (lb <= 1 ? 0.30 : 0.45);
        } else if (sizeInfo.tierId === 'small_oversize') {
            const extraLbs = Math.max(0, Math.ceil(lb - 1));
            base = 9.61 + (extraLbs * 0.42);
            if (isPeak) base += 1.05;
        } else if (sizeInfo.tierId === 'medium_oversize') {
            const extraLbs = Math.max(0, Math.ceil(lb - 1));
            base = 19.05 + (extraLbs * 0.42);
            if (isPeak) base += 1.50;
        } else if (sizeInfo.tierId === 'large_oversize') {
            const extraLbs = Math.max(0, Math.ceil(lb - 90));
            base = 89.98 + (extraLbs * 0.83);
            if (isPeak) base += 3.50;
        } else {
            const extraLbs = Math.max(0, Math.ceil(lb - 90));
            base = 158.49 + (extraLbs * 0.83);
            if (isPeak) base += 5.00;
        }

        // Apply 2026 3.5% Fuel & Logistics surcharge
        const withSurcharge = base * 1.035;
        return Math.round(withSurcharge * 100) / 100;
    }

    function estimateAmazonStorageCost(sizeInfo, season) {
        const isPeak = season === 'oct_dec';
        const ratePerCuFt = sizeInfo.isOversize
            ? (isPeak ? 1.40 : 0.56)
            : (isPeak ? 2.40 : 0.78);
        return Math.round((sizeInfo.cubicFeet * ratePerCuFt) * 100) / 100;
    }

    function detectAmazonRevCategory(title, extraText) {
        const text = `${title || ''} ${extraText || ''}`.toLowerCase();
        if ((/\b(game\s*consoles?|video\s*game\s*consoles?|\bconsoles?\b)\b/i.test(text) || /\b(playstation|ps5|ps4|xbox\s*(?:series|one|360)|nintendo\s*switch|steam\s*deck)\b/i.test(text)) &&
            !/\b(controller|case|cable|skin|cover|stand|bag|headset|charger|disc|cartridge|edition\s*game)\b/i.test(text) &&
            (/\bconsoles?\b/i.test(text) || !/\bgames?\b/i.test(text))) {
            return 'video_game_consoles';
        }
        if (/\b(video\s*games|pc\s*games|nintendo\s*switch\s*game|ps5\s*game|xbox\s*game)\b/i.test(text)) {
            return 'video_games';
        }
        if (/\b(books|hardcover|paperback|isbn|kindle|textbook|novel|comic|manga)\b/i.test(text)) {
            return 'books';
        }
        if (/\b(blu-ray|dvd|vinyl|music\s*cd|audio\s*cd|movies\s*&\s*tv)\b/i.test(text)) {
            return 'music_dvd';
        }
        if (/\b(laptop|macbook|chromebook|desktop|monitor|pc\s*computer|tablet|ipad)\b/i.test(text)) {
            return 'computers';
        }
        if (/\b(headphone|earbud|speaker|tv|camera|smartphone|iphone|galaxy|smartwatch|router|electronics|airpods)\b/i.test(text)) {
            return 'electronics';
        }
        if (/\b(charger|cable|case|adapter|screen\s*protector|usb|mount|accessory)\b/i.test(text)) {
            return 'electronics_acc';
        }
        if (/\b(clothing|shirt|hoodie|jacket|jeans|dress|pants|sweater|apparel|socks|leggings)\b/i.test(text)) {
            return 'apparel';
        }
        if (/\b(shoes|sneakers|boots|sandals|handbag|purse|backpack|sunglasses|luggage)\b/i.test(text)) {
            return 'shoes_bags';
        }
        if (/\b(beauty|skincare|shampoo|makeup|cosmetics|vitamin|supplement|health|personal\s*care|lotion|serum)\b/i.test(text)) {
            return 'beauty_health';
        }
        if (/\b(baby|diaper|stroller|pacifier|infant|toddler|nursery)\b/i.test(text)) {
            return 'baby';
        }
        if (/\b(grocery|gourmet|coffee|tea|snack|chocolate|food|protein\s*bar|beverage)\b/i.test(text)) {
            return 'grocery';
        }
        if (/\b(pet|dog|cat|aquarium|leash|kibble|treats)\b/i.test(text)) {
            return 'pet';
        }
        if (/\b(toys|board\s*game|puzzle|lego|action\s*figure|doll|plush)\b/i.test(text)) {
            return 'toys';
        }
        if (/\b(sports|fitness|camping|hiking|golf|yoga|bike|cycling|outdoors|dumbbells)\b/i.test(text)) {
            return 'sports';
        }
        if (/\b(office|printer\s*paper|pen|notebook|binder|desk\s*organizer)\b/i.test(text)) {
            return 'office';
        }
        if (/\b(drill|wrench|saw|hardware|tools|home\s*improvement|faucet|light\s*fixture)\b/i.test(text)) {
            return 'tools';
        }
        if (/\b(automotive|car\s*part|tire|motor\s*oil|motorcycle|dash\s*cam)\b/i.test(text)) {
            return 'automotive';
        }
        if (/\b(jewelry|necklace|bracelet|earring|ring\s*gold|sterling\s*silver)\b/i.test(text)) {
            return 'jewelry';
        }
        if (/\b(wristwatch|watch\s*band|chronograph|mechanical\s*watch)\b/i.test(text)) {
            return 'watches';
        }
        if (/\b(air\s*fryer|blender|toaster|coffee\s*maker|mixer|cookware|kitchen|home\s*&\s*kitchen|vacuum|bedding)\b/i.test(text)) {
            return 'home_kitchen';
        }
        return 'home_kitchen';
    }

    function scrapeAmazonRevCalcSpecs() {
        let length = 10, width = 8, height = 4, dimUnit = 'in';
        let weight = 1.5, weightUnit = 'lb';
        let foundDims = false;
        let foundWeight = false;

        const detailContainers = document.querySelectorAll(
            '#productDetails_techSpec_section_1 tr, #productDetails_techSpec_section_2 tr, #productDetails_detailBullets_sections1 tr, #detailBullets_feature_div li, #prodDetails tr'
        );

        for (const row of detailContainers) {
            const text = (row.textContent || '').replace(/\s+/g, ' ').trim();
            const lower = text.toLowerCase();

            if (!foundDims && (lower.includes('package dimensions') || lower.includes('product dimensions') || lower.includes('item dimensions'))) {
                const dimMatch = text.match(/([0-9]+(?:\.[0-9]+)?)\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*(inches|inch|in|cm|centimeters)?/i);
                if (dimMatch) {
                    length = parseFloat(dimMatch[1]) || length;
                    width = parseFloat(dimMatch[2]) || width;
                    height = parseFloat(dimMatch[3]) || height;
                    const unitRaw = (dimMatch[4] || '').toLowerCase();
                    dimUnit = unitRaw.startsWith('cm') || unitRaw.startsWith('cent') ? 'cm' : 'in';
                    foundDims = true;
                }
            }

            if (!foundWeight && (lower.includes('item weight') || lower.includes('package weight') || lower.includes('shipping weight'))) {
                const wtMatch = text.match(/([0-9]+(?:\.[0-9]+)?)\s*(pounds|pound|lbs|lb|ounces|ounce|oz|kilograms|kilogram|kg|grams|gram|g)\b/i);
                if (wtMatch) {
                    const rawVal = parseFloat(wtMatch[1]);
                    const rawUnit = wtMatch[2].toLowerCase();
                    if (!isNaN(rawVal) && rawVal > 0) {
                        if (rawUnit.startsWith('oz') || rawUnit.startsWith('ounc')) {
                            weight = rawVal;
                            weightUnit = 'oz';
                        } else if (rawUnit.startsWith('kg') || rawUnit.startsWith('kilo')) {
                            weight = rawVal;
                            weightUnit = 'kg';
                        } else if (rawUnit === 'g' || rawUnit.startsWith('gram')) {
                            weight = rawVal / 1000;
                            weightUnit = 'kg';
                        } else {
                            weight = rawVal;
                            weightUnit = 'lb';
                        }
                        foundWeight = true;
                    }
                }
            }

            if (foundDims && foundWeight) break;
        }

        // Also handle "10 x 8 x 4 inches; 2.5 Pounds" combined format in Amazon bullets
        if ((!foundDims || !foundWeight)) {
            for (const row of detailContainers) {
                const text = (row.textContent || '').replace(/\s+/g, ' ').trim();
                if (!foundDims && /dimensions/i.test(text)) {
                    const m = text.match(/([0-9]+(?:\.[0-9]+)?)\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*(inches|inch|in|cm)?/i);
                    if (m) {
                        length = parseFloat(m[1]) || length;
                        width = parseFloat(m[2]) || width;
                        height = parseFloat(m[3]) || height;
                        dimUnit = (m[4] || '').toLowerCase().startsWith('cm') ? 'cm' : 'in';
                        foundDims = true;
                    }
                }
                if (!foundWeight && /;\s*([0-9]+(?:\.[0-9]+)?)\s*(pounds|lbs|lb|ounces|oz|kg)/i.test(text)) {
                    const m = text.match(/;\s*([0-9]+(?:\.[0-9]+)?)\s*(pounds|lbs|lb|ounces|oz|kg)/i);
                    if (m) {
                        weight = parseFloat(m[1]) || weight;
                        const u = m[2].toLowerCase();
                        weightUnit = u.startsWith('oz') || u.startsWith('ounc') ? 'oz' : (u.startsWith('kg') ? 'kg' : 'lb');
                        foundWeight = true;
                    }
                }
            }
        }

        return { length, width, height, dimUnit, weight, weightUnit, foundDims, foundWeight };
    }

    let proCache = true; // Fully unlocked by default for all users
    let storesCache = { ebay: true, amazon: true, etsy: true, walmart: true, poshmark: true, stripe: true };
    let sourcingCache = [];
    let ratingCache = { calcCount: 0, exportedCsv: false, dismissed: false };

    function syncFromStorage() {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get([PRO_STORAGE_KEY, STORAGE_KEY, SOURCING_STORAGE_KEY, RATING_STORAGE_KEY], (res) => {
                if (res) {
                    if (res[PRO_STORAGE_KEY] !== undefined) {
                        proCache = res[PRO_STORAGE_KEY] === true || res[PRO_STORAGE_KEY] === 'true';
                    }
                    if (res[STORAGE_KEY] && typeof res[STORAGE_KEY] === 'object') {
                        storesCache = { ebay: true, amazon: true, etsy: true, walmart: true, poshmark: true, stripe: true, ...res[STORAGE_KEY] };
                    }
                    if (Array.isArray(res[SOURCING_STORAGE_KEY])) {
                        sourcingCache = [...res[SOURCING_STORAGE_KEY]];
                    }
                    if (res[RATING_STORAGE_KEY] && typeof res[RATING_STORAGE_KEY] === 'object') {
                        ratingCache = { calcCount: 0, exportedCsv: false, dismissed: false, ...res[RATING_STORAGE_KEY] };
                    }
                    if (activeWidgetInstance) {
                        activeWidgetInstance.updateData(scrapeCurrentListing());
                    }
                }
            });
        } else {
            try {
                const storedPro = localStorage.getItem(PRO_STORAGE_KEY);
                if (storedPro !== null) proCache = storedPro === 'true';
            } catch (e) { }
            try {
                const s = localStorage.getItem(STORAGE_KEY);
                if (s) storesCache = { ebay: true, amazon: true, etsy: true, walmart: true, poshmark: true, stripe: true, ...JSON.parse(s) };
            } catch (e) { }
            try {
                const l = localStorage.getItem(SOURCING_STORAGE_KEY);
                if (l) sourcingCache = JSON.parse(l);
            } catch (e) { }
            try {
                const r = localStorage.getItem(RATING_STORAGE_KEY);
                if (r) ratingCache = { calcCount: 0, exportedCsv: false, dismissed: false, ...JSON.parse(r) };
            } catch (e) { }
        }
    }
    syncFromStorage();

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local') {
                if (changes[PRO_STORAGE_KEY] !== undefined) {
                    proCache = changes[PRO_STORAGE_KEY].newValue === true || changes[PRO_STORAGE_KEY].newValue === 'true';
                }
                if (changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
                    storesCache = { ebay: true, amazon: true, etsy: true, walmart: true, poshmark: true, stripe: true, ...changes[STORAGE_KEY].newValue };
                }
                if (changes[SOURCING_STORAGE_KEY] && Array.isArray(changes[SOURCING_STORAGE_KEY].newValue)) {
                    sourcingCache = [...changes[SOURCING_STORAGE_KEY].newValue];
                }
                if (changes[RATING_STORAGE_KEY] && changes[RATING_STORAGE_KEY].newValue) {
                    ratingCache = { calcCount: 0, exportedCsv: false, dismissed: false, ...changes[RATING_STORAGE_KEY].newValue };
                }
                if (activeWidgetInstance) {
                    activeWidgetInstance.updateData(scrapeCurrentListing());
                }
            }
        });
    }

    function isPro() {
        return true;
    }
    function setPro(status) {
        proCache = !!status;
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ [PRO_STORAGE_KEY]: proCache });
        }
        try { localStorage.setItem(PRO_STORAGE_KEY, proCache ? 'true' : 'false'); } catch (e) { }
        if (activeWidgetInstance) {
            activeWidgetInstance.updateData(scrapeCurrentListing());
        }
    }
    function getEnabledStores() {
        return { ebay: true, amazon: true, etsy: true, walmart: true, poshmark: true, stripe: true, ...storesCache };
    }
    function saveEnabledStores(state) {
        storesCache = { ...state };
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ [STORAGE_KEY]: storesCache });
        }
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(storesCache)); } catch (e) { }
    }
    function getSourcingList() {
        return [...sourcingCache];
    }
    function saveSourcingList(list) {
        sourcingCache = [...list];
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ [SOURCING_STORAGE_KEY]: sourcingCache });
        }
        try { localStorage.setItem(SOURCING_STORAGE_KEY, JSON.stringify(sourcingCache)); } catch (e) { }
    }
    function getRatingState() {
        return { ...ratingCache };
    }
    function saveRatingState(state) {
        ratingCache = { ...ratingCache, ...state };
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.set({ [RATING_STORAGE_KEY]: ratingCache });
        }
        try { localStorage.setItem(RATING_STORAGE_KEY, JSON.stringify(ratingCache)); } catch (e) { }
    }
    function shouldShowRatingBanner() {
        return !ratingCache.dismissed && (ratingCache.calcCount >= 3 || ratingCache.exportedCsv);
    }

    const cleanPrice = (str) => {
        if (str === null || str === undefined) return null;
        if (typeof str === 'number') return str > 0 ? parseFloat(str) : null;
        // Clean extracted strings: remove $, USD, commas, and extra whitespace
        const cleanStr = String(str)
            .replace(/USD/gi, '')
            .replace(/[$,]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        const match = cleanStr.match(/([0-9]+(?:\.[0-9]{1,2})?)/);
        if (match && match[1]) {
            const val = parseFloat(match[1]);
            return isNaN(val) || val <= 0 ? null : val;
        }
        return null;
    };

    const parseShippingText = (text) => {
        if (!text) return null;
        const str = String(text).replace(/\s+/g, ' ').trim();
        const lower = str.toLowerCase();

        // 1. High priority: "Cost to ship: $X.XX" or "Cost to ship: FREE"
        const costToShipMatch = str.match(/cost\s+to\s+ship\s*:?\s*(free|\$?\s*[0-9]+(?:\.[0-9]{2})?)/i);
        if (costToShipMatch && costToShipMatch[1]) {
            const valStr = costToShipMatch[1].trim();
            if (/free/i.test(valStr)) return 0.00;
            const num = parseFloat(valStr.replace(/[^0-9.]/g, ''));
            if (!isNaN(num)) return num;
        }

        // 2. High priority: Check for explicit "Free Shipping" / "Free delivery" when not accompanied by conditional spend/order requirements
        if (/^(?:free|free\s+shipping|free\s+delivery|fast\s+'n\s+free|free\s+standard\s+shipping)$/i.test(lower)) {
            return 0.00;
        }

        // 3. Patterns matching shipping with exact dollar amounts
        const patterns = [
            /(?:cost\s+to\s+ship|shipping|delivery|postage)\s*:?\s*(?:us)?\s*\$?\s*([0-9]+\.[0-9]{2})/i,
            /(?:us\s*)?\$([0-9]+\.[0-9]{2})\s*(?:shipping|delivery|postage|standard|expedited|economy|priority)/i,
            /\+\s*\$([0-9]+\.[0-9]{2})/i,
            /(?:or\s+fastest\s+delivery[^\$]*)\$\s*([0-9]+\.[0-9]{2})/i,
            /\$([0-9]+\.[0-9]{2})/
        ];
        for (const pat of patterns) {
            const m = str.match(pat);
            if (m && m[1]) {
                const val = parseFloat(m[1]);
                if (!isNaN(val)) return val;
            }
        }

        // Only fallback to free if unconditionally free (does not say "spend $35", "orders over", etc.)
        if (lower.includes('free') && !/(?:spend|order|when\s+you|over|\+)/i.test(lower)) {
            return 0.00;
        }
        return null;
    };

    const detectCategory = (title, extraText, platform) => {
        const rawCombined = `${title || ''} ${extraText || ''}`.toLowerCase();
        const cleanCombined = rawCombined.replace(/[^a-z0-9\s-]/g, ' ');

        const hasKeyword = (keywords) => {
            for (const kw of keywords) {
                if (kw.includes(' ') || kw.includes('-') || kw.includes('&') || kw.includes('(')) {
                    if (rawCombined.includes(kw) || cleanCombined.includes(kw.replace(/[^a-z0-9]/g, ' '))) {
                        return true;
                    }
                } else {
                    const regex = new RegExp(`(^|[^a-z0-9])${kw}([^a-z0-9]|$)`, 'i');
                    if (regex.test(cleanCombined)) {
                        return true;
                    }
                }
            }
            return false;
        };

        // 1. Direct High-Confidence Book & Media Taxonomy & Format Signals
        const strongMediaSignals = [
            'books & magazines', 'textbooks', 'books', 'book format', 'hardcover', 'paperback',
            'mass market paperback', 'spiral-bound', 'isbn-10', 'isbn-13', 'isbn', '(author)',
            'print length', 'reading age', 'kindle edition', 'kindle store', 'audiobook',
            'audiobooks', 'music & cds', 'vinyl records', 'movies & tv', 'dvds & blu-ray',
            'comic books', 'manga', 'graphic novel', 'graphic novels', 'bestsellers in books',
            'publisher', 'publication date', 'pages', 'illustrated edition', 'abridged',
            'unabridged', 'translated by', 'stripbooks', 'format kindle'
        ];
        for (const signal of strongMediaSignals) {
            if (rawCombined.includes(signal)) {
                return 'media';
            }
        }

        // 2. Direct High-Confidence Electronics Taxonomy
        const strongElectronicsSignals = [
            'electronics', 'electronic', 'cell phones', 'cell phone', 'smartphone',
            'computers', 'computer', 'laptops', 'laptop', 'tablets', 'tablet',
            'audio & sound', 'audio', 'headphones', 'earbuds', 'speakers',
            'cameras, camcorders & drones', 'cameras & photo', 'camera', 'drone',
            'video games & consoles', 'video games', 'gaming console', 'smart home',
            'wearables', 'wearable technology', 'car electronics', 'media players',
            'home audio', 'portable audio', 'computer accessories', 'pc gaming'
        ];

        // 3. Comprehensive Media & Book Keyword Dictionary
        const mediaKeywords = [
            'book', 'books', 'hardcover', 'paperback', 'novel', 'novels', 'textbook', 'textbooks',
            'comic', 'comics', 'manga', 'graphic novel', 'graphic novels', 'dvd', 'dvds',
            'blu-ray', 'bluray', '4k uhd', 'vhs', 'cassette', 'vinyl', 'record album', 'lp',
            'cd', 'cds', 'compact disc', 'audiobook', 'audiobooks', 'video game disc',
            'game cartridge', 'movie', 'movies', 'soundtrack', 'magazine', 'magazines',
            'periodical', 'sheet music', 'playbill', 'score', 'anthology', 'audio cd',
            'kindle', 'audible', 'author', 'isbn', 'isbn-10', 'isbn-13', 'publisher',
            'print length', 'reading age', 'mass market paperback', 'spiral-bound'
        ];

        // If explicit media keyword is found (e.g. "book", "paperback", "novel", "kindle")
        // and item is not clearly hardware/computer/device (like macbook or chromebook), prioritize media
        const isHardwareDevice = /\b(macbook|chromebook|surface\s*pro|notebook\s*(?:pc|laptop)|laptop|desktop|monitor|tablet)\b/i.test(cleanCombined);
        if (hasKeyword(mediaKeywords) && !isHardwareDevice) {
            return 'media';
        }

        if (hasKeyword(strongElectronicsSignals)) {
            return 'electronics';
        }

        // 4. Comprehensive Electronics & Tech Keyword Dictionary
        const electronicsKeywords = [
            'laptop', 'macbook', 'chromebook', 'desktop', 'computer', 'pc', 'monitor', 'display',
            'gpu', 'cpu', 'processor', 'motherboard', 'ram', 'ssd', 'hdd', 'hard drive', 'flash drive',
            'memory card', 'sd card', 'microsd', 'keyboard', 'keycap', 'mouse', 'trackpad', 'webcam',
            'microphone', 'router', 'modem', 'wifi', 'ethernet', 'hub', 'dock', 'docking station',
            'scanner', 'printer', 'toner', 'ink cartridge', 'projector', 'stylus', 'apple pencil',
            'headphone', 'headphones', 'earbud', 'earbuds', 'airpod', 'airpods', 'headset', 'earphone',
            'earphones', 'speaker', 'speakers', 'soundbar', 'subwoofer', 'amplifier', 'amp', 'dac',
            'bluetooth', 'wireless', 'tws', 'noise canceling', 'noise cancelling', 'over-ear', 'in-ear',
            'walkman', 'ipod', 'mp3 player', 'boombox', 'soundcore',
            'phone', 'smartphone', 'iphone', 'android', 'samsung galaxy', 'pixel', 'ipad', 'tablet',
            'smartwatch', 'smart watch', 'apple watch', 'fitbit', 'garmin', 'whoop', 'smart ring',
            'aura ring', 'fitness tracker',
            'camera', 'dslr', 'mirrorless', 'camcorder', 'gopro', 'action cam', 'drone', 'quadcopter',
            'lens', 'tripod', 'gimbal', 'stabilizer', 'ring light', 'softbox', 'flash', 'speedlite',
            'dash cam', 'security camera', 'cctv', 'ring doorbell', 'nest cam',
            'playstation', 'ps5', 'ps4', 'ps3', 'ps2', 'psp', 'ps vita', 'xbox', 'xbox series', 'xbox one',
            'nintendo', 'switch', 'joy-con', 'joycon', 'wii', 'gamecube', 'gameboy', '3ds', '2ds',
            'steam deck', 'rog ally', 'legion go', 'vr headset', 'meta quest', 'oculus', 'htc vive',
            'pico vr', 'controller', 'gamepad', 'joystick', 'arcade stick',
            'charger', 'charging', 'fast charger', 'power bank', 'portable charger', 'battery pack',
            'magsafe', 'wireless charger', 'usb-c', 'type-c', 'lightning cable', 'hdmi', 'displayport',
            'ac adapter', 'power adapter', 'surge protector', 'power strip', 'inverter',
            'electric razor', 'shaver', 'razor', 'trimmer', 'beard trimmer', 'hair clipper', 'clippers',
            'hair dryer', 'blow dryer', 'straightener', 'curling iron', 'curling wand', 'hot air brush',
            'electric toothbrush', 'sonicare', 'oral-b', 'water flosser', 'epilator', 'massage gun',
            'electric massager', 'heating pad', 'treadmill', 'pedometer',
            'smart home', 'alexa', 'echo dot', 'echo show', 'google home', 'nest', 'smart plug',
            'smart bulb', 'led strip', 'smart light', 'tv', 'television', 'oled', 'qled', '4k tv',
            'roku', 'fire tv', 'firestick', 'chromecast', 'apple tv', 'remote control', 'robot vacuum',
            'roomba', 'air purifier', 'dehumidifier', 'humidifier', 'thermostat',
            'apple', 'sony', 'bose', 'sennheiser', 'audio-technica', 'jbl', 'beats', 'anker',
            'belkin', 'logitech', 'razer', 'corsair', 'steelseries', 'hyperx', 'elgato', 'dji',
            'insta360', 'canon', 'nikon', 'fujifilm', 'panasonic lumix', 'asus', 'acer', 'dell',
            'lenovo', 'thinkpad', 'alienware', 'msi', 'braun', 'norelco', 'philips norelco', 'dyson',
            'shark ninja', 'electronic', 'gadget', 'cordless', 'rechargeable', 'digital', 'infrared'
        ];
        if (hasKeyword(electronicsKeywords)) {
            return 'electronics';
        }

        if (hasKeyword(mediaKeywords)) {
            return 'media';
        }

        // 5. Comprehensive Apparel Keyword Dictionary
        const apparelKeywords = [
            'shirt', 't-shirt', 'tee', 'top', 'blouse', 'sweater', 'hoodie', 'sweatshirt', 'cardigan',
            'jacket', 'coat', 'parka', 'blazer', 'vest', 'pants', 'jeans', 'trousers', 'shorts',
            'leggings', 'joggers', 'sweatpants', 'skirt', 'dress', 'gown', 'romper', 'jumpsuit',
            'suit', 'tuxedo', 'shoe', 'shoes', 'sneaker', 'sneakers', 'boot', 'boots', 'heel',
            'heels', 'sandal', 'sandals', 'loafer', 'loafers', 'flat', 'flats', 'slippers', 'socks',
            'underwear', 'boxers', 'briefs', 'bra', 'lingerie', 'sleepwear', 'pajamas', 'swimsuit',
            'bikini', 'trunks', 'hat', 'cap', 'beanie', 'scarf', 'gloves', 'belt', 'tie', 'bag',
            'handbag', 'purse', 'tote', 'backpack', 'wallet', 'clutch', 'crossbody', 'satchel',
            'sunglasses', 'glasses', 'jewelry', 'necklace', 'bracelet', 'ring', 'earring', 'earrings',
            'pendant', 'brooch', 'apparel', 'clothing', 'wear', 'outfit', 'activewear', 'denim'
        ];
        if (hasKeyword(apparelKeywords)) {
            return 'apparel';
        }

        return 'general';
    };

    // Universal Fallback: Scan script[type="application/ld+json"] tags for standard schema entities
    function scanUniversalSchema() {
        let schemaTitle = '';
        let schemaPrice = null;
        let isBookSchema = false;
        const schemas = document.querySelectorAll('script[type="application/ld+json"]');
        for (const s of schemas) {
            try {
                if (!s.textContent) continue;
                const parsed = JSON.parse(s.textContent);
                const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
                while (queue.length > 0) {
                    const item = queue.shift();
                    if (!item || typeof item !== 'object') continue;

                    if (Array.isArray(item['@graph'])) {
                        queue.push(...item['@graph']);
                    }

                    const itemType = String(item['@type'] || '').toLowerCase();
                    if (itemType.includes('book') || itemType.includes('audiobook') || itemType.includes('chapter')) {
                        isBookSchema = true;
                    }

                    if (!schemaTitle && typeof item.name === 'string' && item.name.trim()) {
                        schemaTitle = item.name.trim();
                    }

                    if (!schemaPrice && (item.price !== undefined && item.price !== null)) {
                        schemaPrice = cleanPrice(item.price);
                    }

                    if (!schemaPrice && item.offers) {
                        if (Array.isArray(item.offers)) {
                            for (const off of item.offers) {
                                if (off && (off.price !== undefined || off.lowPrice !== undefined)) {
                                    schemaPrice = cleanPrice(off.price !== undefined ? off.price : off.lowPrice);
                                    if (schemaPrice) break;
                                }
                            }
                        } else if (typeof item.offers === 'object') {
                            schemaPrice = cleanPrice(item.offers.price !== undefined ? item.offers.price : item.offers.lowPrice);
                        }
                    }

                    if (schemaTitle && schemaPrice && isBookSchema) break;
                }
            } catch (e) { }
            if (schemaTitle && schemaPrice && isBookSchema) break;
        }
        return { title: schemaTitle, price: schemaPrice, isBook: isBookSchema };
    }

    function scrapeCurrentListing() {
        const url = (window.location && window.location.href ? window.location.href : '');
        const urlLower = url.toLowerCase();
        const hostname = (window.location && window.location.hostname ? window.location.hostname : '');
        const isAmazon = hostname.includes('amazon.') || urlLower.includes('amazon.');
        const isEbay = hostname.includes('ebay.') || urlLower.includes('ebay.');
        const isPoshmark = hostname.includes('poshmark.') || urlLower.includes('poshmark.');
        const isWalmart = hostname.includes('walmart.') || urlLower.includes('walmart.');
        const isEtsy = hostname.includes('etsy.') || urlLower.includes('etsy.');

        let platform = isPoshmark ? 'Poshmark' : (isAmazon ? 'Amazon' : (isEbay ? 'eBay' : (isWalmart ? 'Walmart' : (isEtsy ? 'Etsy' : 'Custom'))));
        let title = '';
        let price = null;
        let shipping = 0.00;
        let categoryContext = '';
        let isProductListing = false;

        if (isAmazon) {
            // Check if user is actually on an Amazon product page (not home page, deals page, search, cart, etc.)
            const hasAmazonProductUrl = /[\/=](?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})/i.test(url);
            const hasAmazonProductDom = Boolean(
                document.querySelector('#dp, #ppd, #productTitle, input#ASIN[value]') ||
                (document.querySelector('input#ASIN') && document.querySelector('input#ASIN').value && document.querySelector('input#ASIN').value.trim().length === 10)
            );
            isProductListing = hasAmazonProductUrl || hasAmazonProductDom;

            if (!isProductListing) {
                return {
                    platform: 'Amazon',
                    isProductPage: false,
                    isHomePageOrSearch: true,
                    title: '',
                    price: 0,
                    shipping: 0,
                    category: 'general',
                    url: window.location.href
                };
            }

            // Title Selectors: #productTitle, h1#title
            const titleEl = document.querySelector('#productTitle') ||
                document.querySelector('h1#title') ||
                document.querySelector('#title');
            if (titleEl && titleEl.textContent) {
                title = titleEl.textContent.trim().replace(/\s+/g, ' ');
            }

            // Price Selectors:
            // 1. #corePrice_feature_div .a-price .a-offscreen (specific to product buy box)
            const coreOffscreenEl = document.querySelector('#corePrice_feature_div .a-price .a-offscreen') ||
                document.querySelector('#corePriceDisplay_desktop_feature_div .a-price .a-offscreen') ||
                document.querySelector('#apex_desktop .a-price .a-offscreen');
            if (coreOffscreenEl && coreOffscreenEl.textContent) {
                price = cleanPrice(coreOffscreenEl.textContent);
            }

            // 2. #corePriceDisplay_desktop_feature_div span.a-price-whole (paired with .a-price-fraction)
            if (!price) {
                const wholeEl = document.querySelector('#corePriceDisplay_desktop_feature_div span.a-price-whole') ||
                    document.querySelector('#corePrice_feature_div span.a-price-whole');
                const fracEl = document.querySelector('#corePriceDisplay_desktop_feature_div .a-price-fraction') ||
                    document.querySelector('#corePrice_feature_div .a-price-fraction');
                if (wholeEl && wholeEl.textContent) {
                    const wholeStr = wholeEl.textContent.replace(/[^0-9]/g, '');
                    const fracStr = fracEl ? fracEl.textContent.replace(/[^0-9]/g, '') : '00';
                    if (wholeStr) {
                        price = cleanPrice(`${wholeStr}.${fracStr}`);
                    }
                }
            }

            // 3. Fallback within #dp / #ppd buy box area
            if (!price) {
                const buyBoxPriceEl = document.querySelector('#ppd .a-price .a-offscreen') ||
                    document.querySelector('#dp .a-price .a-offscreen') ||
                    document.querySelector('#price_inside_buybox') ||
                    document.querySelector('#newBuyBoxPrice');
                if (buyBoxPriceEl && buyBoxPriceEl.textContent) {
                    price = cleanPrice(buyBoxPriceEl.textContent);
                }
            }

            // 4. Fallback .a-price .a-offscreen ONLY if inside main product container
            if (!price) {
                const offscreenEl = document.querySelector('#centerCol .a-price .a-offscreen') ||
                    document.querySelector('.a-price .a-offscreen');
                if (offscreenEl && offscreenEl.textContent) {
                    price = cleanPrice(offscreenEl.textContent);
                }
            }
            // 5. #priceblock_ourprice, #priceblock_dealprice
            if (!price) {
                const fallbackPriceEl = document.querySelector('#priceblock_ourprice') ||
                    document.querySelector('#priceblock_dealprice');
                if (fallbackPriceEl && fallbackPriceEl.textContent) {
                    price = cleanPrice(fallbackPriceEl.textContent);
                }
            }

            const csaEl = document.querySelector('[data-csa-c-delivery-price]');
            if (csaEl) shipping = parseShippingText(csaEl.getAttribute('data-csa-c-delivery-price')) || 0;

            // Amazon Breadcrumbs & Category / Book Context
            const amazonCategorySelectors = [
                '#wayfinding-breadcrumbs_container',
                '#wayfinding-breadcrumbs_feature_div',
                '.a-breadcrumb',
                '#nav-subnav',
                '#nav-search-dropdown-card',
                '#searchDropdownBox option[selected]',
                '#booksTitle',
                '#books_feature_div',
                '[data-feature-name="booksTitle"]',
                '#productSubtitle',
                '#bylineInfo',
                '#bylineInfo_feature_div',
                '.author',
                '#tmmSwatches',
                '#formatSelectorHeader',
                '#detailBullets_feature_div',
                '#detailBulletsWrapper_feature_div',
                '#rpi-attribute-book_details-fiona_pages',
                '#rpi-attribute-book_details-isbn13',
                '#rpi-attribute-book_details-isbn10',
                '#rpi-attribute-book_details-publication_date',
                '#rpi-attribute-audiobook_details-release_date',
                '#productDetailsTable'
            ];
            for (const sel of amazonCategorySelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    categoryContext += ` ${el.textContent.trim().replace(/\s+/g, ' ')}`;
                }
            }

            let isAmazonBook = false;
            const amazonBookEl = document.querySelector('#booksTitle, #books_feature_div, [data-feature-name="booksTitle"], #tmmSwatches, #formatSelectorHeader, #rpi-attribute-book_details-fiona_pages, #rpi-attribute-book_details-isbn13, #rpi-attribute-book_details-isbn10, #rpi-attribute-book_details-publication_date, #rpi-attribute-audiobook_details-release_date');
            if (amazonBookEl) {
                isAmazonBook = true;
            }

            const canonicalHref = (document.querySelector('link[rel="canonical"]') || {}).href || '';
            const ogType = document.querySelector('meta[property="og:type"]');
            if ((ogType && ogType.content && ogType.content.toLowerCase().includes('book')) ||
                /[\/=](283155|books|stripbooks)[\/?=&#]/i.test(canonicalHref)) {
                isAmazonBook = true;
                categoryContext += ' book media';
            }

            if (document.querySelector('a[href*="/bestsellers/books"]') ||
                document.querySelector('a[href*="/Books/"]') ||
                document.querySelector('a[href*="node=283155"]') ||
                (window.location && window.location.href && /[\/=](283155|books|stripbooks)[\/?=&#]/i.test(window.location.href))) {
                isAmazonBook = true;
                categoryContext += ' books media';
            }
            if (isAmazonBook) {
                categoryContext += ' book format hardcover paperback novel';
            }
        } else if (isEbay) {
            // Verify eBay is on an active item page (e.g., /itm/ or item title container)
            const hasEbayProductUrl = /\/itm(?:\/|\?|%2F)([0-9]{9,14})/i.test(url);
            const hasEbayProductDom = Boolean(
                document.querySelector('h1.x-item-title__mainTitle, h1#itemTitle, #prcIsum, [data-testid="x-price-primary"]')
            );
            isProductListing = hasEbayProductUrl || hasEbayProductDom;

            if (!isProductListing) {
                return {
                    platform: 'eBay',
                    isProductPage: false,
                    isHomePageOrSearch: true,
                    title: '',
                    price: 0,
                    shipping: 0,
                    category: 'general',
                    url: window.location.href
                };
            }

            // Title Selectors: h1.x-item-title__mainTitle .ux-textspans, h1#itemTitle
            const titleEl = document.querySelector('h1.x-item-title__mainTitle .ux-textspans') ||
                document.querySelector('h1#itemTitle') ||
                document.querySelector('.x-item-title__mainTitle .ux-textspans') ||
                document.querySelector('#itemTitle');
            if (titleEl && titleEl.textContent) {
                title = titleEl.textContent.trim().replace(/^details about\s*/i, '').replace(/\s+/g, ' ');
            }

            // Price Selectors:
            // 1. [data-testid="x-price-primary"] .ux-textspans
            // 2. .x-bin-price__content .ux-textspans
            // 3. #prcIsum, #mm-saleDscPrc
            // 4. .main-price-val .ux-textspans
            const ebayPriceSelectors = [
                '[data-testid="x-price-primary"] .ux-textspans',
                '.x-bin-price__content .ux-textspans',
                '#prcIsum',
                '#mm-saleDscPrc',
                '.main-price-val .ux-textspans'
            ];
            for (const sel of ebayPriceSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    const parsed = cleanPrice(el.textContent);
                    if (parsed && parsed > 0) {
                        price = parsed;
                        break;
                    }
                }
            }

            const shipEl = document.querySelector('[data-testid="ux-labels-values--shipping"]') ||
                document.querySelector('.ux-labels-values--shipping');
            if (shipEl) shipping = parseShippingText(shipEl.textContent) || 0;

            const breadcrumbs = document.querySelector('.breadcrumbs') || document.querySelector('.seo-breadcrumb-text');
            if (breadcrumbs) categoryContext += ` ${breadcrumbs.textContent}`;
        } else if (isPoshmark) {
            // Verify Poshmark is on a specific product listing (/listing/ or .listing__title / .listing__price)
            const hasPoshmarkProductUrl = /\/listing\//i.test(url);
            const hasPoshmarkProductDom = Boolean(
                document.querySelector('h1.listing__title, .listing__price, [data-test="listing-price"]')
            );
            isProductListing = hasPoshmarkProductUrl || hasPoshmarkProductDom;

            if (!isProductListing) {
                return {
                    platform: 'Poshmark',
                    isProductPage: false,
                    isHomePageOrSearch: true,
                    title: '',
                    price: 0,
                    shipping: 0,
                    category: 'apparel',
                    url: window.location.href
                };
            }

            // Title Selectors: h1.listing__title, [data-test="listing-title"]
            const titleEl = document.querySelector('h1.listing__title') ||
                document.querySelector('[data-test="listing-title"]') ||
                document.querySelector('h1.listing__title-large') ||
                document.querySelector('.listing__title');
            if (titleEl && titleEl.textContent) {
                title = titleEl.textContent.trim().replace(/\s+/g, ' ');
            }

            // Price Selectors:
            // 1. p.p--t--1.fw--bold
            // 2. [data-test="listing-price"]
            // 3. .listing__price
            const poshPriceSelectors = [
                'p.p--t--1.fw--bold',
                '[data-test="listing-price"]',
                '.listing__price'
            ];
            for (const sel of poshPriceSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    const parsed = cleanPrice(el.textContent);
                    if (parsed && parsed > 0) {
                        price = parsed;
                        break;
                    }
                }
            }

            // Next.js __NEXT_DATA__ fallback for Poshmark
            if (!price || !title) {
                const nextScript = document.querySelector('#__NEXT_DATA__');
                if (nextScript && nextScript.textContent) {
                    try {
                        const nextData = JSON.parse(nextScript.textContent);
                        const pp = nextData?.props?.pageProps;
                        const listing = pp?.listing || pp?.post || pp?.item || pp?.data || pp?.initialReduxState?.listing;
                        if (listing) {
                            if (!title) {
                                if (listing.title) title = listing.title;
                                else if (listing.name) title = listing.name;
                            }
                            if (!price) {
                                if (listing.price_amount && listing.price_amount.val) price = cleanPrice(listing.price_amount.val);
                                else if (listing.price) price = cleanPrice(listing.price);
                                else if (listing.original_price) price = cleanPrice(listing.original_price);
                            }
                            if (listing.shipping_price) shipping = cleanPrice(listing.shipping_price) || 0;
                            else if (listing.shipping_rate) shipping = cleanPrice(listing.shipping_rate) || 0;
                            else if (listing.shipping_fee) shipping = cleanPrice(listing.shipping_fee) || 0;

                            const getFieldText = (f) => (typeof f === 'object' ? f.display || f.name || f.title || '' : String(f || ''));
                            categoryContext += ` ${getFieldText(listing.department)} ${getFieldText(listing.category)} ${getFieldText(listing.sub_category)} ${listing.description || ''}`;
                        }
                    } catch (e) { }
                }
            }

            // Poshmark DOM Shipping Detection
            if (shipping === 0) {
                const poshShippingSelectors = [
                    '.listing__shipping-info',
                    '[data-test="shipping-info"]',
                    '.shipping-discount-text',
                    '[data-test="shipping-discount"]',
                    '.listing__policy-info',
                    'div.listing__shipping',
                    'p.listing__shipping',
                    '[data-et-name="shipping"]',
                    '.shipping-info',
                    '.card__shipping',
                    '.pdp__details'
                ];
                for (const sel of poshShippingSelectors) {
                    const el = document.querySelector(sel);
                    if (el && el.textContent) {
                        const parsed = parseShippingText(el.textContent);
                        if (parsed !== null && parsed > 0) {
                            shipping = parsed;
                            break;
                        }
                    }
                }
            }

            // Fallback: Scan text nodes mentioning shipping
            if (shipping === 0) {
                const candidates = Array.from(document.querySelectorAll('div, p, span, li')).filter(el => {
                    return el.children.length <= 3 && /shipping/i.test(el.textContent || '');
                });
                for (const el of candidates) {
                    const parsed = parseShippingText(el.textContent);
                    if (parsed !== null && parsed > 0) {
                        shipping = parsed;
                        break;
                    }
                }
            }

            // If still no shipping detected, use current standard Poshmark flat rates ($6.49 US / $13.49 CA)
            if (shipping === 0) {
                shipping = urlLower.includes('poshmark.ca') ? 13.49 : 6.49;
            }
        } else if (isWalmart) {
            // Verify Walmart is on a product page (/ip/ or item title container)
            const hasWalmartProductUrl = /\/ip(?:\/|_)/i.test(url);
            const hasWalmartProductDom = Boolean(
                document.querySelector('h1#main-title, h1[itemprop="name"], [data-testid="price-wrap"], span[itemprop="price"]')
            );
            isProductListing = hasWalmartProductUrl || hasWalmartProductDom;

            if (!isProductListing) {
                return {
                    platform: 'Walmart',
                    isProductPage: false,
                    isHomePageOrSearch: true,
                    title: '',
                    price: 0,
                    shipping: 0,
                    category: 'general',
                    url: window.location.href
                };
            }

            // Title Selectors: h1#main-title, h1[itemprop="name"]
            const titleEl = document.querySelector('h1#main-title') ||
                document.querySelector('h1[itemprop="name"]') ||
                document.querySelector('#main-title') ||
                document.querySelector('h1');
            if (titleEl && titleEl.textContent) {
                title = titleEl.textContent.trim().replace(/\s+/g, ' ');
            }

            // Price Selectors:
            // 1. span[itemprop="price"]
            // 2. [data-testid="price-wrap"] span
            // 3. span.inline-flex.flex-column
            const walmartPriceSelectors = [
                'span[itemprop="price"]',
                '[data-testid="price-wrap"] span',
                'span.inline-flex.flex-column'
            ];
            for (const sel of walmartPriceSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    const parsed = cleanPrice(el.textContent);
                    if (parsed && parsed > 0) {
                        price = parsed;
                        break;
                    }
                }
            }

            const shipEl = document.querySelector('[data-testid="fulfillment-shipping"]') ||
                document.querySelector('[data-testid="shipping-info"]');
            if (shipEl) shipping = parseShippingText(shipEl.textContent) || 0;

            const breadcrumbs = document.querySelector('nav[aria-label="breadcrumb"]') || document.querySelector('.breadcrumb');
            if (breadcrumbs && breadcrumbs.textContent) categoryContext += ` ${breadcrumbs.textContent}`;
        } else if (isEtsy) {
            // Verify Etsy is on an active listing page (/listing/ or buy box title)
            const hasEtsyProductUrl = /\/listing\//i.test(url);
            const hasEtsyProductDom = Boolean(
                document.querySelector('h1[data-buy-box-listing-title], div[data-component="listing-page-title"], div[data-buy-box-region="price"], p[data-buy-box-listing-price]')
            );
            isProductListing = hasEtsyProductUrl || hasEtsyProductDom;

            if (!isProductListing) {
                return {
                    platform: 'Etsy',
                    isProductPage: false,
                    isHomePageOrSearch: true,
                    title: '',
                    price: 0,
                    shipping: 0,
                    category: 'general',
                    url: window.location.href
                };
            }
            // Etsy Title Selectors
            const etsyTitleSelectors = [
                'h1[data-buy-box-listing-title]',
                'h1.wt-text-body-01',
                'h1.wt-text-body-03',
                'h1.wt-line-height-tight',
                'div[data-component="listing-page-title"] h1',
                'h1'
            ];
            for (const sel of etsyTitleSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    title = el.textContent.trim().replace(/\s+/g, ' ');
                    if (title) break;
                }
            }

            // Etsy Price Selectors
            const etsyPriceSelectors = [
                'p.wt-text-title-larger span.currency-value',
                'div[data-buy-box-region="price"] p',
                'span.currency-value',
                '[data-selector="price-only"]',
                '.wt-text-title-larger',
                'p[data-buy-box-listing-price]',
                'p.wt-text-title-03',
                'div[data-buy-box-region="price"]'
            ];
            for (const sel of etsyPriceSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    const parsed = cleanPrice(el.textContent);
                    if (parsed && parsed > 0) {
                        price = parsed;
                        break;
                    }
                }
            }

            // Etsy Shipping Selectors
            const etsyShippingSelectors = [
                'div[data-selector="shipping-section"]',
                'div[data-component="shipping-and-returns"]',
                '#shipping-and-returns',
                'div.processing-and-shipping',
                'div[data-buy-box-region="shipping"]',
                '[data-sub-component="shipping-price"]',
                '[data-selector="shipping-cost"]',
                '.wt-badge'
            ];
            for (const sel of etsyShippingSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent) {
                    const parsedShip = parseShippingText(el.textContent);
                    if (parsedShip !== null && parsedShip > 0) {
                        shipping = parsedShip;
                        break;
                    }
                }
            }

            // 2. Scan elements containing "Cost to ship" text
            if (shipping === 0) {
                const candidates = Array.from(document.querySelectorAll('div, p, span, tr, td')).filter(el => {
                    return el.children.length <= 3 && /cost\s+to\s+ship/i.test(el.textContent || '');
                });
                for (const el of candidates) {
                    const parsed = parseShippingText(el.textContent);
                    if (parsed !== null && parsed > 0) {
                        shipping = parsed;
                        break;
                    }
                    if (el.nextElementSibling) {
                        const parsedNext = parseShippingText(el.nextElementSibling.textContent);
                        if (parsedNext !== null && parsedNext > 0) {
                            shipping = parsedNext;
                            break;
                        }
                    }
                }
            }

            // 3. Fallback: Search anywhere in document text for "Cost to ship: $X.XX"
            if (shipping === 0 && document.body) {
                const bodyText = document.body.innerText || document.body.textContent || '';
                const match = bodyText.match(/cost\s+to\s+ship\s*:?\s*\$?\s*([0-9]+\.[0-9]{2})/i);
                if (match && match[1]) {
                    const val = parseFloat(match[1]);
                    if (!isNaN(val) && val > 0) {
                        shipping = val;
                    }
                }
            }

            // Etsy Category / Breadcrumbs
            const catBreadcrumbs = document.querySelector('ul[data-bread-crumbs]') ||
                document.querySelector('.wt-breadcrumbs') ||
                document.querySelector('nav[aria-label="Breadcrumb"]');
            if (catBreadcrumbs && catBreadcrumbs.textContent) {
                categoryContext += ` ${catBreadcrumbs.textContent}`;
            }
        }

        // Universal Fallback (Schema / JSON-LD):
        // If DOM selectors fail on any platform, scan script[type="application/ld+json"] tags
        const schema = scanUniversalSchema();
        if (schema.isBook) {
            categoryContext += ' books media book format hardcover paperback novel';
        }
        if (!title && schema.title) title = schema.title;
        if (!price && schema.price) price = schema.price;

        // Final title fallback
        if (!title && document.title) {
            title = document.title.replace(/\s*[-|]\s*(amazon|ebay|poshmark|walmart|etsy).*$/i, '').trim();
        }

        const category = detectCategory(title, categoryContext);
        const amazonCategory = isAmazon ? detectAmazonRevCategory(title, categoryContext) : 'home_kitchen';
        const amazonSpecs = isAmazon ? scrapeAmazonRevCalcSpecs() : null;
        const ebayCategory = isEbay ? detectEbayRevCategory(title, categoryContext, price) : 'most';
        const walmartCategory = isWalmart ? detectWalmartRevCategory(title, categoryContext) : 'home_kitchen';
        const walmartSpecs = isWalmart ? scrapeWalmartRevSpecs() : null;
        return {
            platform,
            isProductPage: true,
            isHomePageOrSearch: false,
            title: title || (document.title ? document.title.substring(0, 60) : `${platform} Listing`),
            price: price || 0,
            shipping: shipping || 0,
            category,
            amazonCategory,
            amazonSpecs,
            ebayCategory,
            walmartCategory,
            walmartSpecs,
            url: window.location.href
        };
    }

    let activeWidgetInstance = null;

    function createOrUpdateWidget(forcedData = null) {
        if (!document.body && !document.documentElement) return null;

        const data = forcedData || scrapeCurrentListing();
        let container = document.getElementById('seller-calc-overlay-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'seller-calc-overlay-container';
            const parent = document.body || document.documentElement;
            parent.appendChild(container);
        }

        let currentData = { ...data };
        let costVal = 0.00;
        let sellPriceVal = currentData.price > 0 ? currentData.price : 0.00;
        let shippingVal = currentData.shipping > 0 ? currentData.shipping : 0.00;
        let selectedCategory = currentData.category ? currentData.category : 'general';
        let isWindowExpanded = false;

        function renderFullWidget() {
            isWindowExpanded = true;
            const list = getSourcingList();
            const listCount = list.length;
            const showScrapedBanner = currentData.price > 0;

            container.innerHTML = `
                <div class="seller-calc-window">
                    <!-- Main Calculator View -->
                    <div id="seller-calc-view-main">
                        <div class="seller-calc-header-bar">
                            <h3 class="seller-calc-title">
                                ${APP_ICON_URL ? `<img src="${APP_ICON_URL}" class="seller-calc-title-icon" alt="" />` : ''}
                                <span>Seller Fees & Profits</span>
                            </h3>
                            <div class="seller-calc-header-actions">
                                <button id="sc-headerListBtn" class="seller-calc-header-btn" title="View Sourcing Scout List">
                                    <span>📋 Sheet</span><span class="seller-calc-count-pill" id="sc-headerListCount">${listCount}</span>
                                </button>
                                <button id="sc-toSettingsBtn" class="seller-calc-header-btn" title="Configure Stores">
                                    🏪 Stores
                                </button>
                                <button id="sc-toSupportBtn" class="seller-calc-icon-btn" title="FAQ & Contact" aria-label="FAQ and Contact">?</button>
                                <button id="sc-minimizeBtn" class="seller-calc-close-btn" title="Minimize Widget">✕</button>
                            </div>
                        </div>

                        <!-- 1-Click Auto-Fill Button -->
                        <button id="sc-scrapeBtn" class="seller-calc-scrape-btn" title="Auto-fill listing details">
                            <div class="seller-calc-btn-left">
                                <span>⚡</span>
                                <span>1-Click Listing Auto-Fill</span>
                            </div>
                        </button>

                        <!-- Scraped Item Banner -->
                        <div id="sc-scrapedBanner" class="seller-calc-scraped-banner" style="${showScrapedBanner ? '' : 'display: none;'}">
                            <div class="seller-calc-scraped-details">
                                <span class="seller-calc-scraped-tag" id="sc-scrapedPlatform">${currentData.platform}</span>
                                <span class="seller-calc-scraped-title" id="sc-scrapedTitle" title="${currentData.title}">${currentData.title}</span>
                            </div>
                        </div>

                        ${isAmazonComSite() ? `
                        <!-- Amazon Revenue Calculator Button (amazon.com only) -->
                        <button type="button" id="sc-amazonRevBtn" class="seller-calc-amazon-rev-btn" title="Open Amazon FBA / FBM Revenue Calculator">
                            <span>📊</span>
                            <span>Amazon Revenue Calculator</span>
                            <span class="seller-calc-amazon-rev-pill">FBA / FBM</span>
                            <span class="seller-calc-new-badge">New</span>
                        </button>
                        ` : ''}

                        ${isEbayComSite() ? `
                        <!-- eBay Fee & Profit Calculator Button (ebay.com only) -->
                        <button type="button" id="sc-ebayRevBtn" class="seller-calc-ebay-rev-btn" title="Open eBay Fee & Profit Calculator">
                            <span>🏷️</span>
                            <span>eBay Fee & Profit Calculator</span>
                            <span class="seller-calc-ebay-rev-pill">eBay Fees</span>
                            <span class="seller-calc-new-badge">New</span>
                        </button>
                        ` : ''}

                        ${isPoshmarkSite() ? `
                        <!-- Poshmark Fee & Profit Calculator Button (poshmark.com / .ca only) -->
                        <button type="button" id="sc-poshRevBtn" class="seller-calc-posh-rev-btn" title="Open Poshmark Fee & Profit Calculator">
                            <span>👗</span>
                            <span>Poshmark Fee & Profit Calculator</span>
                            <span class="seller-calc-posh-rev-pill">20% / $2.95</span>
                            <span class="seller-calc-new-badge">New</span>
                        </button>
                        ` : ''}

                        ${isWalmartSite() ? `
                        <!-- Walmart Revenue Calculator Button (walmart.com only) -->
                        <button type="button" id="sc-walmartRevBtn" class="seller-calc-walmart-rev-btn" title="Open Walmart WFS / FBM Revenue Calculator">
                            <span>✴️</span>
                            <span>Walmart Revenue Calculator</span>
                            <span class="seller-calc-walmart-rev-pill">WFS / FBM</span>
                            <span class="seller-calc-new-badge">New</span>
                        </button>
                        ` : ''}

                        ${isEtsySite() ? `
                        <!-- Etsy Revenue Calculator Button (etsy.com only) -->
                        <button type="button" id="sc-etsyRevBtn" class="seller-calc-etsy-rev-btn" title="Open Etsy Revenue & Offsite Ads Calculator">
                            <span>🧶</span>
                            <span>Etsy Revenue Calculator</span>
                            <span class="seller-calc-etsy-rev-pill">Etsy + Ads</span>
                            <span class="seller-calc-new-badge">New</span>
                        </button>
                        ` : ''}

                        <!-- Status Toast Message -->
                        <div id="sc-statusMsg" class="seller-calc-status" style="display: none;"></div>

                        <div class="seller-calc-field">
                            <label>Product Category</label>
                            <select id="sc-category" class="seller-calc-select">
                                <option value="general" ${selectedCategory === 'general' ? 'selected' : ''}>General Merchandise</option>
                                <option value="electronics" ${selectedCategory === 'electronics' ? 'selected' : ''}>Consumer Electronics (8%–9.35%)</option>
                                <option value="apparel" ${selectedCategory === 'apparel' ? 'selected' : ''}>Apparel / Fashion (15%–17%)</option>
                                <option value="media" ${selectedCategory === 'media' ? 'selected' : ''}>Books & Media</option>
                            </select>
                        </div>

                        <div class="seller-calc-grid-2">
                            <div class="seller-calc-field">
                                <label>Cost of Item ($)</label>
                                <input type="number" id="sc-cost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="${costVal > 0 ? costVal.toFixed(2) : ''}">
                            </div>
                            <div class="seller-calc-field">
                                <label>Selling Price ($)</label>
                                <input type="number" id="sc-sellPrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="${sellPriceVal > 0 ? sellPriceVal.toFixed(2) : ''}">
                            </div>
                        </div>

                        <div class="seller-calc-field">
                            <label>Est. Shipping & Materials ($)</label>
                            <input type="number" id="sc-shipping" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="${shippingVal > 0 ? shippingVal.toFixed(2) : '0.00'}">
                        </div>

                        <!-- 5-Column Results Table -->
                        <table class="seller-calc-table" id="sc-table">
                            <thead>
                                <tr>
                                    <th>Channel</th>
                                    <th>Fee</th>
                                    <th>Break-Even</th>
                                    <th>Profit</th>
                                    <th>ROI</th>
                                </tr>
                            </thead>
                            <tbody id="sc-tableBody"></tbody>
                        </table>

                        <!-- Sourcing Action Bar -->
                        <div class="seller-calc-action-bar">
                            <button id="sc-saveToSourcingBtn" class="seller-calc-action-btn seller-calc-save-action" title="Save to Sourcing List">
                                <span>💾 Save to Sourcing List</span>
                            </button>
                            <button id="sc-openSourcingBtn" class="seller-calc-action-btn seller-calc-view-action" title="Open Scouted List">
                                <span>📋 Scout List</span>
                                <span class="seller-calc-count-pill" id="sc-sourcingBadge">${listCount}/50</span>
                            </button>
                        </div>
                    </div>

                    <!-- Amazon Revenue Calculator View (FBA / FBM) -->
                    <div id="seller-calc-view-amazon" style="display: none;">
                        <div class="seller-calc-amz-header-bar">
                            <div class="seller-calc-fulfillment-toggle" role="group" aria-label="Fulfillment Method">
                                <button type="button" id="sc-amzModeFbaBtn" class="seller-calc-toggle-pill active-fba" title="Amazon Fulfillment (FBA)">FBA</button>
                                <button type="button" id="sc-amzModeFbmBtn" class="seller-calc-toggle-pill" title="Your Fulfillment (FBM)">FBM</button>
                            </div>
                            <button type="button" id="sc-backFromAmazonBtn" class="seller-calc-header-btn">← Back</button>
                        </div>

                        <div class="seller-calc-amz-subtitle-row">
                            <span class="seller-calc-amz-subtitle" id="sc-amzModeSubtitle">📦 Amazon Fulfillment (FBA)</span>
                            <span class="seller-calc-amz-tier-badge" id="sc-amzSizeTierBadge">Large Standard</span>
                        </div>

                        <div class="seller-calc-field">
                            <label>Amazon Product Category</label>
                            <select id="sc-amzCategory" class="seller-calc-select">
                                ${AMAZON_REV_CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                            </select>
                        </div>

                        <div class="seller-calc-grid-2">
                            <div class="seller-calc-field">
                                <label>Item Price ($)</label>
                                <input type="number" id="sc-amzItemPrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                            </div>
                            <div class="seller-calc-field" id="sc-amzShipChargeField" style="display: none;">
                                <label>Shipping Charge ($)</label>
                                <input type="number" id="sc-amzShipCharge" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                            </div>
                            <div class="seller-calc-field" id="sc-amzCogsFbaWrap">
                                <label>Cost of Product ($)</label>
                                <input type="number" id="sc-amzCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                            </div>
                        </div>

                        <div class="seller-calc-grid-2" id="sc-amzFbmCogsSalesRow" style="display: none;">
                            <div class="seller-calc-field">
                                <label>Cost of Product ($)</label>
                                <input type="number" id="sc-amzCostFbm" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                            </div>
                            <div class="seller-calc-field">
                                <label>Total Sales Price</label>
                                <div id="sc-amzSalesPriceDisplay" class="seller-calc-input" style="background: #0f172a !important; color: #38bdf8 !important; font-weight: 700;">$0.00</div>
                            </div>
                        </div>

                        <div id="sc-amzPackageSection">
                            <div class="seller-calc-field">
                                <label>Package Dimensions (L × W × H)</label>
                                <div class="seller-calc-amz-dims-row">
                                    <input type="number" id="sc-amzDimL" class="seller-calc-input" placeholder="L" min="0" step="0.1" inputmode="decimal" value="10">
                                    <input type="number" id="sc-amzDimW" class="seller-calc-input" placeholder="W" min="0" step="0.1" inputmode="decimal" value="8">
                                    <input type="number" id="sc-amzDimH" class="seller-calc-input" placeholder="H" min="0" step="0.1" inputmode="decimal" value="4">
                                    <select id="sc-amzDimUnit" class="seller-calc-select">
                                        <option value="in" selected>in</option>
                                        <option value="cm">cm</option>
                                    </select>
                                </div>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Unit Weight</label>
                                    <div class="seller-calc-amz-weight-row">
                                        <input type="number" id="sc-amzWeight" class="seller-calc-input" placeholder="1.5" min="0" step="0.01" inputmode="decimal" value="1.5">
                                        <select id="sc-amzWeightUnit" class="seller-calc-select">
                                            <option value="lb" selected>lb</option>
                                            <option value="oz">oz</option>
                                            <option value="kg">kg</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="seller-calc-field">
                                    <label>Est. Monthly Sales (Units)</label>
                                    <input type="number" id="sc-amzEstSales" class="seller-calc-input" placeholder="1" min="1" step="1" inputmode="numeric" value="1">
                                </div>
                            </div>
                        </div>

                        <!-- Amazon Fees Breakdown Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-amz-card-header">
                                <span>Amazon Fees</span>
                                <span id="sc-amzTotalFees">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span id="sc-amzReferralLabel">Referral Fee</span>
                                <span id="sc-amzReferralFee">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <label class="seller-calc-amz-plan-toggle" title="Individual selling plan charges $0.99 per item">
                                    <input type="checkbox" id="sc-amzIndividualPlan">
                                    <span>Fixed Closing Fee (Individual $0.99)</span>
                                </label>
                                <span id="sc-amzFixedFee">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span>Variable Closing Fee</span>
                                <span id="sc-amzVarClosingFee">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row seller-calc-amz-row-muted">
                                <span>Digital Services Fee</span>
                                <span>$0.00</span>
                            </div>
                        </div>

                        <!-- FBA Fulfillment, Storage & Inbound Card -->
                        <div class="seller-calc-amz-card" id="sc-amzFbaCostsCard">
                            <div class="seller-calc-amz-card-header">
                                <span>Fulfillment, Storage & Inbound</span>
                                <span id="sc-amzFbaOpsTotal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span>FBA Fulfillment Fee <span class="seller-calc-amz-row-muted" id="sc-amzShipWeightHint"></span></span>
                                <div class="seller-calc-amz-inline-input-wrap">
                                    <button type="button" id="sc-amzResetFbaBtn" class="seller-calc-amz-auto-btn" style="display: none;" title="Reset to estimated FBA fee">Auto</button>
                                    <input type="number" id="sc-amzFbaFeeInput" class="seller-calc-amz-mini-input" min="0" step="0.01" inputmode="decimal" placeholder="0.00">
                                </div>
                            </div>

                            <hr class="seller-calc-amz-divider">

                            <div class="seller-calc-amz-row">
                                <span>Monthly Storage Season</span>
                                <span id="sc-amzStoragePerUnit">$0.00</span>
                            </div>
                            <div class="seller-calc-season-group">
                                <button type="button" id="sc-amzSeasonOffPeak" class="seller-calc-season-btn active">Jan – Sep</button>
                                <button type="button" id="sc-amzSeasonPeak" class="seller-calc-season-btn">Oct – Dec</button>
                            </div>
                            <div class="seller-calc-amz-row seller-calc-amz-row-muted" style="margin-bottom: 4px;">
                                <span>Monthly storage / unit (<span id="sc-amzCuFtHint">0.00</span> cu ft)</span>
                                <div class="seller-calc-amz-inline-input-wrap">
                                    <button type="button" id="sc-amzResetStorageBtn" class="seller-calc-amz-auto-btn" style="display: none;" title="Reset to estimated storage">Auto</button>
                                    <input type="number" id="sc-amzStorageInput" class="seller-calc-amz-mini-input" min="0" step="0.01" inputmode="decimal" placeholder="0.00">
                                </div>
                            </div>
                            <div class="seller-calc-amz-row seller-calc-amz-row-muted" style="margin-bottom: 4px;">
                                <span>Avg. inventory units stored</span>
                                <input type="number" id="sc-amzAvgInventory" class="seller-calc-amz-mini-input" min="1" step="1" inputmode="numeric" value="1">
                            </div>

                            <hr class="seller-calc-amz-divider">

                            <div class="seller-calc-amz-row">
                                <span>Inbounding / Placement Cost ($)</span>
                                <input type="number" id="sc-amzInboundCost" class="seller-calc-amz-mini-input" min="0" step="0.01" inputmode="decimal" value="0.00">
                            </div>
                        </div>

                        <!-- FBM Fulfillment & Storage Card -->
                        <div class="seller-calc-amz-card" id="sc-amzFbmCostsCard" style="display: none;">
                            <div class="seller-calc-amz-card-header">
                                <span>Your Fulfillment (FBM) Costs</span>
                                <span id="sc-amzFbmOpsTotal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row" style="margin-bottom: 4px;">
                                <span>Shipping & Packaging Cost ($)</span>
                                <input type="number" id="sc-amzFbmFulfillCost" class="seller-calc-amz-mini-input" min="0" step="0.01" inputmode="decimal" value="0.00">
                            </div>
                            <div class="seller-calc-amz-row" style="margin-bottom: 4px;">
                                <span>Monthly Storage Cost / Unit ($)</span>
                                <input type="number" id="sc-amzFbmStorageCost" class="seller-calc-amz-mini-input" min="0" step="0.01" inputmode="decimal" value="0.00">
                            </div>
                            <div class="seller-calc-amz-row seller-calc-amz-row-muted">
                                <span>Est. Monthly Sales (Units)</span>
                                <input type="number" id="sc-amzFbmEstSales" class="seller-calc-amz-mini-input" min="1" step="1" inputmode="numeric" value="1">
                            </div>
                        </div>

                        <!-- Summary Metrics -->
                        <div class="seller-calc-amz-summary-grid" style="margin-bottom: 0;">
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Cost / Unit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-amzCostPerUnit">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Net Profit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-amzNetProfit">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Net Margin</span>
                                <span class="seller-calc-amz-summary-val" id="sc-amzNetMargin">0.0%</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label" id="sc-amzRoiOrTotalLabel">ROI</span>
                                <span class="seller-calc-amz-summary-val" id="sc-amzRoiVal">-</span>
                            </div>
                        </div>
                    </div>

                    <!-- eBay Fee & Profit Calculator View -->
                    <div id="seller-calc-view-ebay" style="display: none;">
                        <div class="seller-calc-header-bar">
                            <span class="seller-calc-ebay-subtitle">
                                <span>🏷️ eBay Fee & Profit Calculator</span>
                            </span>
                            <button type="button" id="sc-backFromEbayBtn" class="seller-calc-header-btn">← Back</button>
                        </div>

                        <div class="seller-calc-amz-subtitle-row">
                            <span class="seller-calc-amz-row-muted">Pricing Information</span>
                            <span class="seller-calc-ebay-site-badge" id="sc-ebSiteBadge">eBay.com (US)</span>
                        </div>

                        <!-- Pricing & Costs Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Item price ($)</label>
                                    <input type="number" id="sc-ebItemPrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                                </div>
                                <div class="seller-calc-field">
                                    <label>Shipping price ($)</label>
                                    <input type="number" id="sc-ebShipPrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Item costs ($)</label>
                                    <input type="number" id="sc-ebItemCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                                </div>
                                <div class="seller-calc-field">
                                    <label>Shipping costs ($)</label>
                                    <input type="number" id="sc-ebShipCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-field" style="margin-bottom: 0;">
                                <label>Other costs ($)</label>
                                <input type="number" id="sc-ebOtherCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                            </div>
                        </div>

                        <!-- eBay Fees Settings & Breakdown Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-amz-card-header">
                                <span>eBay Fees</span>
                                <span id="sc-ebHeaderFees">$0.00</span>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>eBay site</label>
                                    <select id="sc-ebSite" class="seller-calc-select">
                                        <option value="ebay_us" selected>eBay.com (US)</option>
                                        <option value="ebay_ca">eBay.ca (CA)</option>
                                        <option value="ebay_uk">eBay.co.uk (UK)</option>
                                        <option value="ebay_au">eBay.com.au (AU)</option>
                                    </select>
                                </div>
                                <div class="seller-calc-field">
                                    <label>Seller type</label>
                                    <select id="sc-ebSellerType" class="seller-calc-select">
                                        <option value="nostore" selected>No store / Starter</option>
                                        <option value="store">Store (Basic+)</option>
                                    </select>
                                </div>
                            </div>

                            <div class="seller-calc-field">
                                <label>Category</label>
                                <select id="sc-ebCategory" class="seller-calc-select">
                                    ${EBAY_REV_CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                                </select>
                            </div>

                            <div class="seller-calc-field">
                                <label>Buyer location</label>
                                <select id="sc-ebBuyerLoc" class="seller-calc-select">
                                    <option value="domestic" selected>Domestic buyer</option>
                                    <option value="intl">International buyer (+1.65%)</option>
                                    <option value="eis">eBay Int'l Shipping (0% fee)</option>
                                </select>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field" style="margin-bottom: 4px;">
                                    <label>Promoted ads (%)</label>
                                    <input type="number" id="sc-ebPromotedPct" class="seller-calc-input" placeholder="0" min="0" step="0.1" inputmode="decimal" value="0">
                                </div>
                                <div class="seller-calc-field" style="margin-bottom: 4px;">
                                    <label>Sales tax ($)</label>
                                    <input type="number" id="sc-ebSalesTax" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-ebay-chk-row">
                                <label class="seller-calc-ebay-chk-label" title="10% discount on Final Value Fee for Top Rated Plus listings">
                                    <input type="checkbox" id="sc-ebTopRated">
                                    <span>Top Rated Plus (10% off FVF)</span>
                                </label>
                            </div>

                            <hr class="seller-calc-amz-divider">

                            <div class="seller-calc-amz-row">
                                <span id="sc-ebFvfLabel">Final Value Fee (13.6%)</span>
                                <span id="sc-ebFvfVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span>Per-Order Fee</span>
                                <span id="sc-ebPerOrderVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row" id="sc-ebIntlRow" style="display: none;">
                                <span>International Fee (1.65%)</span>
                                <span id="sc-ebIntlVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row" id="sc-ebPromotedRow" style="display: none;">
                                <span>Promoted Ads Fee</span>
                                <span id="sc-ebPromotedVal">$0.00</span>
                            </div>
                        </div>

                        <!-- 4 Summary Cards matching eBay Calculator -->
                        <div class="seller-calc-ebay-summary-grid">
                            <div class="seller-calc-ebay-summary-card">
                                <span class="seller-calc-amz-summary-label">Fees</span>
                                <span class="seller-calc-amz-summary-val" id="sc-ebTotalFeesVal">$0.00</span>
                                <span class="seller-calc-ebay-summary-sub" id="sc-ebFeesPctSub">0.0% of the sale</span>
                            </div>
                            <div class="seller-calc-ebay-summary-card">
                                <span class="seller-calc-amz-summary-label">Break Even Price</span>
                                <span class="seller-calc-amz-summary-val" id="sc-ebBreakEvenVal">$0.00</span>
                                <span class="seller-calc-ebay-summary-sub">Min. item price</span>
                            </div>
                            <div class="seller-calc-ebay-summary-card">
                                <span class="seller-calc-amz-summary-label">Expenses</span>
                                <span class="seller-calc-amz-summary-val" id="sc-ebExpensesVal">$0.00</span>
                                <span class="seller-calc-ebay-summary-sub">Item + Ship + Other</span>
                            </div>
                            <div class="seller-calc-ebay-summary-card">
                                <span class="seller-calc-amz-summary-label">Profit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-ebProfitVal">$0.00</span>
                                <span class="seller-calc-ebay-summary-sub" id="sc-ebMarginSub">0.0% margin</span>
                            </div>
                        </div>
                    </div>

                    <!-- Poshmark Fee & Profit Calculator View -->
                    <div id="seller-calc-view-poshmark" style="display: none;">
                        <div class="seller-calc-header-bar">
                            <span class="seller-calc-posh-subtitle">
                                <span>👗 Poshmark Calculator</span>
                            </span>
                            <button type="button" id="sc-backFromPoshBtn" class="seller-calc-header-btn">← Back</button>
                        </div>

                        <div class="seller-calc-amz-subtitle-row">
                            <span class="seller-calc-amz-row-muted">Sale & Cost Inputs</span>
                            <span class="seller-calc-posh-site-badge" id="sc-pmSiteBadge">Poshmark US</span>
                        </div>

                        <!-- Sale Price & Cost of Goods Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Sale Price ($)</label>
                                    <input type="number" id="sc-pmSalePrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                                </div>
                                <div class="seller-calc-field">
                                    <label><span class="seller-calc-posh-dot" style="background:#ef4444;"></span>Cost of Goods ($)</label>
                                    <input type="number" id="sc-pmCogs" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                                </div>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field" style="margin-bottom: 0;">
                                    <label>Supplies / Other ($)</label>
                                    <input type="number" id="sc-pmOtherCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                                <div class="seller-calc-field" style="margin-bottom: 0;">
                                    <label>Promoted Closet ($)</label>
                                    <input type="number" id="sc-pmPromotedSpend" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>
                        </div>

                        <!-- Shipping Discount & Overweight Label Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-amz-card-header">
                                <span>Shipping & Label Options</span>
                                <span id="sc-pmShipOpsTotal">$0.00</span>
                            </div>

                            <div class="seller-calc-field">
                                <label>Seller Shipping Discount</label>
                                <select id="sc-pmShipDiscountPreset" class="seller-calc-select">
                                    <option value="none" selected>No Shipping Discount ($0.00)</option>
                                    <option value="otl">Offer Discount ($4.99 Ship / -$1.50)</option>
                                    <option value="free">Free Shipping (-$6.49 US / -CA$13.49)</option>
                                    <option value="custom">Custom Discount ($)</option>
                                </select>
                            </div>

                            <div class="seller-calc-field" id="sc-pmCustomShipWrap" style="display: none;">
                                <label>Custom Shipping Discount ($)</label>
                                <input type="number" id="sc-pmCustomShipDisc" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                            </div>

                            <div class="seller-calc-field" style="margin-bottom: 0;">
                                <label>Package Weight (Label Tier)</label>
                                <select id="sc-pmOverweightTier" class="seller-calc-select">
                                    <option value="0" selected>Up to 5 lbs (Standard Label — $0.00)</option>
                                    <option value="5">5.01 – 10 lbs (Upgraded Label +$5.00)</option>
                                    <option value="10">10.01 – 15 lbs (Upgraded Label +$10.00)</option>
                                </select>
                            </div>
                        </div>

                        <!-- Taxes and Fees Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-amz-card-header">
                                <span>Taxes and Fees</span>
                                <span id="sc-pmTaxesFeesTotal">$0.00</span>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Poshmark Region</label>
                                    <select id="sc-pmRegion" class="seller-calc-select">
                                        <option value="posh_us" selected>Poshmark US (.com)</option>
                                        <option value="posh_ca">Poshmark CA (.ca)</option>
                                    </select>
                                </div>
                                <div class="seller-calc-field">
                                    <label>Sales Tax Rate (%)</label>
                                    <input type="number" id="sc-pmTaxRate" class="seller-calc-input" placeholder="0" min="0" step="0.1" inputmode="decimal" value="0">
                                </div>
                            </div>

                            <div class="seller-calc-amz-row">
                                <span><span class="seller-calc-posh-dot" style="background:#eab308;"></span>Sales Tax Amount</span>
                                <span id="sc-pmTaxAmount">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span><span class="seller-calc-posh-dot" style="background:#a855f7;"></span>Poshmark Fee</span>
                                <span id="sc-pmFeeVal">$2.95</span>
                            </div>
                            <div class="seller-calc-amz-row" id="sc-pmShipDiscRow" style="display: none;">
                                <span>Shipping Discount</span>
                                <span id="sc-pmShipDiscVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row" id="sc-pmOverweightRow" style="display: none;">
                                <span>Overweight Label Fee</span>
                                <span id="sc-pmOverweightVal">$0.00</span>
                            </div>
                            <div class="seller-calc-posh-note" id="sc-pmFeeNote">* Poshmark Fee: 20% if $15+, $2.95 if under $15</div>
                        </div>

                        <!-- Summary Cards -->
                        <div class="seller-calc-ebay-summary-grid">
                            <div class="seller-calc-ebay-summary-card">
                                <span class="seller-calc-amz-summary-label"><span class="seller-calc-posh-dot" style="background:#38bdf8;"></span>Net Profit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-pmNetProfit">$0.00</span>
                                <span class="seller-calc-ebay-summary-sub" id="sc-pmRoiSub">ROI: -</span>
                            </div>
                            <div class="seller-calc-ebay-summary-card">
                                <span class="seller-calc-amz-summary-label">Profit Margin</span>
                                <span class="seller-calc-amz-summary-val" id="sc-pmProfitMargin">0.0%</span>
                                <span class="seller-calc-ebay-summary-sub" id="sc-pmBreakEvenSub">Break-Even: $2.95</span>
                            </div>
                        </div>
                    </div>

                    <!-- Walmart Revenue Calculator View (WFS / FBM) -->
                    <div id="seller-calc-view-walmart" style="display: none;">
                        <div class="seller-calc-amz-header-bar">
                            <div class="seller-calc-fulfillment-toggle" role="group" aria-label="Walmart Fulfillment Method">
                                <button type="button" id="sc-wmModeWfsBtn" class="seller-calc-toggle-pill active-wfs" title="Walmart Fulfillment Services (WFS)">WFS</button>
                                <button type="button" id="sc-wmModeFbmBtn" class="seller-calc-toggle-pill" title="Fulfilled by Merchant (FBM)">FBM</button>
                            </div>
                            <button type="button" id="sc-backFromWalmartBtn" class="seller-calc-header-btn">← Back</button>
                        </div>

                        <div class="seller-calc-amz-subtitle-row">
                            <span class="seller-calc-wm-subtitle" id="sc-wmModeSubtitle">📦 WFS · Walmart Ships</span>
                            <span class="seller-calc-wm-tier-badge" id="sc-wmSizeTierBadge">Standard · 2 lb</span>
                        </div>

                        <div class="seller-calc-field">
                            <label>Walmart Category</label>
                            <select id="sc-wmCategory" class="seller-calc-select">
                                ${WALMART_REV_CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                            </select>
                        </div>

                        <div class="seller-calc-grid-2">
                            <div class="seller-calc-field">
                                <label>Selling Price ($)</label>
                                <input type="number" id="sc-wmSellPrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                            </div>
                            <div class="seller-calc-field">
                                <label>Cost of Goods ($)</label>
                                <input type="number" id="sc-wmCogs" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                            </div>
                        </div>

                        <!-- WFS Specific Inputs -->
                        <div id="sc-wmWfsInputsSection">
                            <div class="seller-calc-field">
                                <label>Package Dimensions (L × W × H)</label>
                                <div class="seller-calc-amz-dims-row">
                                    <input type="number" id="sc-wmDimL" class="seller-calc-input" placeholder="L" min="0" step="0.1" inputmode="decimal" value="8">
                                    <input type="number" id="sc-wmDimW" class="seller-calc-input" placeholder="W" min="0" step="0.1" inputmode="decimal" value="6">
                                    <input type="number" id="sc-wmDimH" class="seller-calc-input" placeholder="H" min="0" step="0.1" inputmode="decimal" value="4">
                                    <select id="sc-wmDimUnit" class="seller-calc-select">
                                        <option value="in" selected>in</option>
                                        <option value="cm">cm</option>
                                    </select>
                                </div>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Packaged Weight</label>
                                    <div class="seller-calc-amz-weight-row">
                                        <input type="number" id="sc-wmWeight" class="seller-calc-input" placeholder="0.8" min="0" step="0.01" inputmode="decimal" value="0.8">
                                        <select id="sc-wmWeightUnit" class="seller-calc-select">
                                            <option value="lb" selected>lb</option>
                                            <option value="oz">oz</option>
                                            <option value="kg">kg</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="seller-calc-field">
                                    <label>Inbound + Prep ($)</label>
                                    <input type="number" id="sc-wmInboundCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-field">
                                <label>Months in Storage</label>
                                <input type="number" id="sc-wmMonthsStorage" class="seller-calc-input" placeholder="1" min="0" step="0.5" inputmode="decimal" value="1">
                                <div class="seller-calc-wfs-chips">
                                    <label class="seller-calc-wfs-chip" title="+$0.50 per unit WFS apparel surcharge">
                                        <input type="checkbox" id="sc-wmWfsApparel">
                                        <span>Apparel (+$0.50)</span>
                                    </label>
                                    <label class="seller-calc-wfs-chip" title="+$0.50 per unit WFS hazmat surcharge">
                                        <input type="checkbox" id="sc-wmWfsHazmat">
                                        <span>Hazmat (+$0.50)</span>
                                    </label>
                                    <label class="seller-calc-wfs-chip" title="Oct–Dec peak storage rate ($2.25/cu ft vs $0.75/cu ft)">
                                        <input type="checkbox" id="sc-wmWfsQ4Peak">
                                        <span>Q4 Peak Storage</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <!-- FBM Specific Inputs -->
                        <div id="sc-wmFbmInputsSection" style="display: none;">
                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Shipping + Packaging ($)</label>
                                    <input type="number" id="sc-wmFbmShipCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                                <div class="seller-calc-field">
                                    <label>Buyer Shipping Charge ($)</label>
                                    <input type="number" id="sc-wmFbmShipCharge" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>
                        </div>

                        <!-- Walmart Fees & Fulfillment Breakdown Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-amz-card-header">
                                <span id="sc-wmBreakdownTitle">WFS Fee Breakdown</span>
                                <span id="sc-wmTotalCostVal">$0.00</span>
                            </div>

                            <div class="seller-calc-amz-row">
                                <span id="sc-wmReferralLabel">Referral Fee (15.0%)</span>
                                <span id="sc-wmReferralFee">$0.00</span>
                            </div>

                            <!-- WFS breakdown rows -->
                            <div id="sc-wmWfsBreakdownRows">
                                <div class="seller-calc-amz-row">
                                    <span>WFS Fulfillment <span class="seller-calc-amz-row-muted" id="sc-wmShipWeightHint">(2 lb)</span></span>
                                    <div class="seller-calc-amz-inline-input-wrap">
                                        <button type="button" id="sc-wmResetWfsBtn" class="seller-calc-amz-auto-btn" style="display: none;" title="Reset to estimated WFS fee">Auto</button>
                                        <input type="number" id="sc-wmWfsFeeInput" class="seller-calc-amz-mini-input" min="0" step="0.01" inputmode="decimal" placeholder="0.00">
                                    </div>
                                </div>
                                <div class="seller-calc-amz-row seller-calc-amz-row-muted">
                                    <span>Storage (<span id="sc-wmCuFtHint">0.11</span> cu ft)</span>
                                    <span id="sc-wmStorageFeeVal">$0.00</span>
                                </div>
                                <div class="seller-calc-amz-row seller-calc-amz-row-muted">
                                    <span>Inbound + Prep</span>
                                    <span id="sc-wmInboundFeeVal">$0.00</span>
                                </div>
                            </div>

                            <!-- FBM breakdown rows -->
                            <div id="sc-wmFbmBreakdownRows" style="display: none;">
                                <div class="seller-calc-amz-row seller-calc-amz-row-muted">
                                    <span>Total Sales Price</span>
                                    <span id="sc-wmFbmTotalSalesVal">$0.00</span>
                                </div>
                                <div class="seller-calc-amz-row seller-calc-amz-row-muted">
                                    <span>Shipping + Packaging</span>
                                    <span id="sc-wmFbmShipCostVal">$0.00</span>
                                </div>
                            </div>
                        </div>

                        <!-- Summary Metrics (Isolated to Active Mode Only) -->
                        <div class="seller-calc-amz-summary-grid" style="margin-bottom: 0;">
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Cost / Unit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-wmCostPerUnit">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Net Profit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-wmNetProfit">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Net Margin</span>
                                <span class="seller-calc-amz-summary-val" id="sc-wmNetMargin">0.0%</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">ROI</span>
                                <span class="seller-calc-amz-summary-val" id="sc-wmRoiVal">-</span>
                            </div>
                        </div>
                    </div>

                    <!-- Etsy Revenue Calculator View -->
                    <div id="seller-calc-view-etsy" style="display: none;">
                        <div class="seller-calc-header-bar">
                            <span class="seller-calc-et-subtitle">
                                <span>🧶 Etsy Revenue Calculator</span>
                            </span>
                            <button type="button" id="sc-backFromEtsyBtn" class="seller-calc-header-btn">← Back</button>
                        </div>

                        <div class="seller-calc-amz-subtitle-row">
                            <span class="seller-calc-amz-row-muted">Revenue & Your Costs</span>
                            <span class="seller-calc-et-country-badge" id="sc-etCountryBadge">United States</span>
                        </div>

                        <!-- Revenue & Discount Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Sale price ($)</label>
                                    <input type="number" id="sc-etSalePrice" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                                </div>
                                <div class="seller-calc-field">
                                    <label>Shipping charged ($)</label>
                                    <input type="number" id="sc-etShipCharged" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-field">
                                <label>Discount</label>
                                <div class="seller-calc-et-discount-row">
                                    <input type="number" id="sc-etDiscountVal" class="seller-calc-input" placeholder="0" min="0" step="0.01" inputmode="decimal" value="0">
                                    <div class="seller-calc-et-unit-toggle" role="group" aria-label="Discount Type">
                                        <button type="button" id="sc-etDiscDollarBtn" class="seller-calc-et-unit-btn active">$</button>
                                        <button type="button" id="sc-etDiscPctBtn" class="seller-calc-et-unit-btn">%</button>
                                    </div>
                                </div>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Cost of item ($)</label>
                                    <input type="number" id="sc-etItemCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal">
                                </div>
                                <div class="seller-calc-field">
                                    <label>Shipping cost ($)</label>
                                    <input type="number" id="sc-etShipCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field" style="margin-bottom: 0;">
                                    <label>Other / Supplies ($)</label>
                                    <input type="number" id="sc-etOtherCost" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                                <div class="seller-calc-field" style="margin-bottom: 0;">
                                    <label>Etsy Ads Spend ($)</label>
                                    <input type="number" id="sc-etAdSpend" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>
                        </div>

                        <!-- Fees & Ads Card -->
                        <div class="seller-calc-amz-card">
                            <div class="seller-calc-amz-card-header">
                                <span>Fees & Ads Breakdown</span>
                                <span id="sc-etHeaderFees">$0.00</span>
                            </div>

                            <div class="seller-calc-grid-2">
                                <div class="seller-calc-field">
                                    <label>Seller country</label>
                                    <select id="sc-etCountry" class="seller-calc-select">
                                        <option value="us" selected>United States</option>
                                        <option value="uk">United Kingdom</option>
                                        <option value="ca">Canada</option>
                                        <option value="au">Australia</option>
                                    </select>
                                </div>
                                <div class="seller-calc-field">
                                    <label>Buyer Sales Tax ($)</label>
                                    <input type="number" id="sc-etSalesTax" class="seller-calc-input" placeholder="0.00" min="0" step="0.01" inputmode="decimal" value="0.00">
                                </div>
                            </div>

                            <div class="seller-calc-field">
                                <label>Advertising (Offsite Ads)</label>
                                <select id="sc-etOffsiteAds" class="seller-calc-select">
                                    <option value="0" selected>No Offsite Ads (0%)</option>
                                    <option value="0.15">Offsite Ads — Under $10k/yr (15%)</option>
                                    <option value="0.12">Offsite Ads — $10k+/yr (12%)</option>
                                </select>
                            </div>

                            <hr class="seller-calc-amz-divider">

                            <div class="seller-calc-amz-row">
                                <span>Listing Fee</span>
                                <span id="sc-etListingFeeVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span>Transaction Fee (6.5%)</span>
                                <span id="sc-etTxFeeVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row">
                                <span id="sc-etProcFeeLabel">Payment Processing (3% + $0.25)</span>
                                <span id="sc-etProcFeeVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row" id="sc-etRegRow" style="display: none;">
                                <span id="sc-etRegLabel">Regulatory Operating Fee</span>
                                <span id="sc-etRegFeeVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-row" id="sc-etOffsiteRow" style="display: none;">
                                <span id="sc-etOffsiteLabel">Offsite Ads Fee (15%)</span>
                                <span id="sc-etOffsiteFeeVal">$0.00</span>
                            </div>
                        </div>

                        <!-- Summary Cards -->
                        <div class="seller-calc-amz-summary-grid" style="margin-bottom: 0;">
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Total Fees</span>
                                <span class="seller-calc-amz-summary-val" id="sc-etTotalFeesVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Net Profit</span>
                                <span class="seller-calc-amz-summary-val" id="sc-etNetProfitVal">$0.00</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">Margin</span>
                                <span class="seller-calc-amz-summary-val" id="sc-etMarginVal">0.0%</span>
                            </div>
                            <div class="seller-calc-amz-summary-card">
                                <span class="seller-calc-amz-summary-label">ROI</span>
                                <span class="seller-calc-amz-summary-val" id="sc-etRoiVal">-</span>
                            </div>
                        </div>
                    </div>

                    <!-- Sourcing Scout List View -->
                    <div id="seller-calc-view-sourcing" style="display: none;">
                        <div class="seller-calc-header-bar">
                            <h3 class="seller-calc-title">Sourcing Scout List (<span id="sc-sourcingTitleCount">${listCount}</span>/50)</h3>
                            <button id="sc-backFromListBtn" class="seller-calc-header-btn">← Back</button>
                        </div>
                        <div class="seller-calc-stats-grid">
                            <div class="seller-calc-stat-card">
                                <span class="seller-calc-stat-label">Total Items</span>
                                <span class="seller-calc-stat-val" id="sc-statItems">${listCount} / 50</span>
                            </div>
                            <div class="seller-calc-stat-card">
                                <span class="seller-calc-stat-label">Total Profit</span>
                                <span class="seller-calc-stat-val seller-calc-stat-profit" id="sc-statProfit">$0.00</span>
                            </div>
                            <div class="seller-calc-stat-card">
                                <span class="seller-calc-stat-label">Avg ROI</span>
                                <span class="seller-calc-stat-val" id="sc-statRoi">0%</span>
                            </div>
                        </div>
                        <div class="seller-calc-sourcing-btns-row">
                            <button id="sc-exportCsvBtn" class="seller-calc-export-csv-btn">📥 Export Clean CSV Sheet</button>
                            <button id="sc-clearListBtn" class="seller-calc-clear-list-btn" title="Clear all scouted items">🗑️ Clear</button>
                        </div>
                        <div class="seller-calc-items-container" id="sc-itemsContainer"></div>
                    </div>

                    <!-- Stores Settings View -->
                    <div id="seller-calc-view-settings" style="display: none;">
                        <div class="seller-calc-header-bar">
                            <h3 class="seller-calc-title">🏪 Store Preferences</h3>
                            <button id="sc-backFromSettingsBtn" class="seller-calc-header-btn">← Back</button>
                        </div>
                        <div id="sc-storesList"></div>
                    </div>

                    <!-- FAQ & Contact View -->
                    <div id="seller-calc-view-support" style="display: none;">
                        <div class="seller-calc-header-bar">
                            <h3 class="seller-calc-title">💬 FAQ & Contact</h3>
                            <button id="sc-backFromSupportBtn" class="seller-calc-header-btn">← Back</button>
                        </div>

                        <div class="seller-calc-support-card">
                            <p class="seller-calc-support-heading">Have a feature idea, concern, or bug?</p>
                            <p class="seller-calc-support-text">Like to share a new feature to add, or have concerns or bugs to report? Simply reach out to us anytime:</p>
                            <div class="seller-calc-support-email-box">qualityservicewarehouse@gmail.com</div>
                            <div class="seller-calc-support-actions">
                                <a href="mailto:qualityservicewarehouse@gmail.com?subject=Seller%20Fees%20%26%20Profits%20Calculator%20Feedback" class="seller-calc-support-primary-btn">✉️ Email Support</a>
                                <button type="button" id="sc-copyEmailBtn" class="seller-calc-support-secondary-btn">📋 Copy Email</button>
                            </div>
                        </div>

                        <div class="seller-calc-faq-section">
                            <div class="seller-calc-faq-heading">Quick FAQ</div>
                            <div class="seller-calc-faq-item">
                                <div class="seller-calc-faq-q">Which sites support 1-Click Auto-Fill?</div>
                                <div class="seller-calc-faq-a">Amazon, eBay, Walmart, Poshmark, and Etsy product listing pages.</div>
                            </div>
                            <div class="seller-calc-faq-item">
                                <div class="seller-calc-faq-q">How is Break-Even calculated?</div>
                                <div class="seller-calc-faq-a">It calculates the minimum selling price needed to cover Item Cost, Shipping, and each store's percentage + fixed fees ($0.00 net profit).</div>
                            </div>
                            <div class="seller-calc-faq-item">
                                <div class="seller-calc-faq-q">Where is my Scout List data stored?</div>
                                <div class="seller-calc-faq-a">100% locally in your browser. Nothing is sent to external servers, and all features are completely free.</div>
                            </div>
                        </div>
                    </div>

                    <!-- Tiny Non-Intrusive Rating Banner -->
                    <div id="sc-rateBanner" class="seller-calc-rate-banner" style="display: none;">
                        <a href="${RATING_URL}" target="_blank" rel="noopener noreferrer" id="sc-rateLink" class="seller-calc-rate-link">Saved you time? Leave a quick rating ⭐</a>
                        <button type="button" id="sc-dismissRateBtn" class="seller-calc-rate-dismiss" title="Dismiss" aria-label="Dismiss rating prompt">×</button>
                    </div>
                </div>
            `;

            const viewMain = container.querySelector('#seller-calc-view-main');
            const viewAmazon = container.querySelector('#seller-calc-view-amazon');
            const viewEbay = container.querySelector('#seller-calc-view-ebay');
            const viewPoshmark = container.querySelector('#seller-calc-view-poshmark');
            const viewWalmart = container.querySelector('#seller-calc-view-walmart');
            const viewEtsy = container.querySelector('#seller-calc-view-etsy');
            const viewSourcing = container.querySelector('#seller-calc-view-sourcing');
            const viewSettings = container.querySelector('#seller-calc-view-settings');
            const viewSupport = container.querySelector('#seller-calc-view-support');
            const rateBanner = container.querySelector('#sc-rateBanner');
            let currentActiveView = viewMain;
            let lastCountedCalcKey = '';
            let calcCountTimer = null;

            function updateRatingBanner() {
                if (!rateBanner) return;
                const onEligibleView = currentActiveView === viewMain || currentActiveView === viewSourcing;
                rateBanner.style.display = (onEligibleView && shouldShowRatingBanner()) ? 'flex' : 'none';
            }

            function scheduleCalcCount(sellPrice) {
                if (sellPrice <= 0 || ratingCache.dismissed || ratingCache.calcCount >= 3) return;
                const calcKey = `${window.location.href}|${sellPrice.toFixed(2)}`;
                if (calcKey === lastCountedCalcKey) return;
                clearTimeout(calcCountTimer);
                calcCountTimer = setTimeout(() => {
                    if (sellPriceVal <= 0) return;
                    const latestKey = `${window.location.href}|${sellPriceVal.toFixed(2)}`;
                    if (latestKey === lastCountedCalcKey) return;
                    lastCountedCalcKey = latestKey;
                    saveRatingState({ calcCount: (ratingCache.calcCount || 0) + 1 });
                    updateRatingBanner();
                }, 1000);
            }

            const costInp = container.querySelector('#sc-cost');
            const sellPriceInp = container.querySelector('#sc-sellPrice');
            const shippingInp = container.querySelector('#sc-shipping');
            const categorySelect = container.querySelector('#sc-category');
            const tableBody = container.querySelector('#sc-tableBody');
            const statusMsg = container.querySelector('#sc-statusMsg');

            function showToast(msg, typeClass = 'seller-calc-status-success') {
                if (!statusMsg) return;
                statusMsg.className = `seller-calc-status ${typeClass}`;
                statusMsg.textContent = msg;
                statusMsg.style.display = 'block';
                setTimeout(() => {
                    statusMsg.style.display = 'none';
                }, 3000);
            }

            function calculate() {
                const cost = Math.max(0, parseFloat(costInp.value) || 0);
                const sellPrice = Math.max(0, parseFloat(sellPriceInp.value) || 0);
                const shipping = Math.max(0, parseFloat(shippingInp.value) || 0);
                const cat = categorySelect.value || 'general';

                costVal = cost;
                sellPriceVal = sellPrice;
                shippingVal = shipping;
                selectedCategory = cat;

                const rates = CATEGORY_RATES[cat] || CATEGORY_RATES.general;
                const enabledStores = getEnabledStores();
                const activePlatforms = PLATFORMS_META.filter(p => enabledStores[p.id] !== false);

                tableBody.innerHTML = '';
                if (sellPrice <= 0 || activePlatforms.length === 0) return;

                let maxProfit = -Infinity;
                const results = activePlatforms.map(p => {
                    const platformRate = rates[p.id] || { rate: 0.15, fixed: 0.30, label: p.baseName };
                    const fee = (sellPrice * platformRate.rate) + platformRate.fixed;
                    const profit = sellPrice - (cost + shipping + fee);
                    const roi = cost > 0 ? (profit / cost) * 100 : 0;
                    const denom = 1 - platformRate.rate;
                    const breakEven = denom > 0 ? (cost + shipping + platformRate.fixed) / denom : 0;
                    const isUnderBreakEven = sellPrice < breakEven;
                    if (profit > maxProfit) maxProfit = profit;
                    return { ...p, label: platformRate.label, fee, profit, roi, breakEven, isUnderBreakEven };
                });

                results.forEach(item => {
                    const tr = document.createElement('tr');
                    const isBest = item.profit === maxProfit && item.profit > 0;
                    const isNeg = item.profit < 0;
                    const profitClass = item.isUnderBreakEven || isNeg ? 'seller-calc-negative-val seller-calc-under-breakeven' : (isBest ? 'seller-calc-best-val' : '');
                    const formattedProfit = isNeg ? `-$${Math.abs(item.profit).toFixed(2)}` : `$${item.profit.toFixed(2)}`;

                    tr.innerHTML = `
                        <td>${item.label}</td>
                        <td>$${item.fee.toFixed(2)}</td>
                        <td>$${item.breakEven.toFixed(2)}</td>
                        <td class="${profitClass}">
                            <div>${formattedProfit}</div>
                            ${item.isUnderBreakEven ? '<span class="seller-calc-badge-under">Under</span>' : ''}
                        </td>
                        <td>${cost > 0 ? `${item.roi.toFixed(0)}%` : '-'}</td>
                    `;
                    tableBody.appendChild(tr);
                });

                scheduleCalcCount(sellPrice);
            }

            function restrictToPositiveNumbers(input) {
                if (!input) return;

                // 1. Block keydown for -, +, e, E, and duplicate decimal point
                input.addEventListener('keydown', (e) => {
                    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
                        e.preventDefault();
                        return;
                    }
                    if (e.key === '.') {
                        const val = input.value || '';
                        const selStart = input.selectionStart;
                        const selEnd = input.selectionEnd;
                        const selectedText = (selStart !== null && selEnd !== null) ? val.slice(selStart, selEnd) : '';
                        if (val.includes('.') && !selectedText.includes('.')) {
                            e.preventDefault();
                            return;
                        }
                    }
                });

                // 2. Block beforeinput for mobile, virtual keyboards, drag-and-drop
                input.addEventListener('beforeinput', (e) => {
                    if (e.data) {
                        if (/[-+eE]/.test(e.data)) {
                            e.preventDefault();
                            return;
                        }
                        if (e.data.includes('.')) {
                            const val = input.value || '';
                            const selStart = input.selectionStart;
                            const selEnd = input.selectionEnd;
                            const selectedText = (selStart !== null && selEnd !== null) ? val.slice(selStart, selEnd) : '';
                            if (val.includes('.') && !selectedText.includes('.')) {
                                e.preventDefault();
                                return;
                            }
                        }
                    }
                });

                // 3. Intercept paste to clean any invalid numbers (e.g. -3-4, --4, ++4, +-9000)
                input.addEventListener('paste', (e) => {
                    e.preventDefault();
                    const clipboardData = e.clipboardData || window.clipboardData;
                    const text = clipboardData ? clipboardData.getData('text') : '';
                    if (!text) return;

                    let clean = text.replace(/[^0-9.]/g, '');
                    const dotIndex = clean.indexOf('.');
                    if (dotIndex !== -1) {
                        clean = clean.slice(0, dotIndex + 1) + clean.slice(dotIndex + 1).replace(/\./g, '');
                    }

                    if (clean) {
                        const val = input.value || '';
                        const selStart = input.selectionStart !== null ? input.selectionStart : val.length;
                        const selEnd = input.selectionEnd !== null ? input.selectionEnd : val.length;
                        let combined = val.slice(0, selStart) + clean + val.slice(selEnd);
                        const firstDot = combined.indexOf('.');
                        if (firstDot !== -1) {
                            combined = combined.slice(0, firstDot + 1) + combined.slice(firstDot + 1).replace(/\./g, '');
                        }

                        const num = parseFloat(combined);
                        if (!isNaN(num) && num >= 0) {
                            input.value = combined;
                            input.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                    }
                });

                // 4. Block drag and drop of text
                input.addEventListener('drop', (e) => {
                    e.preventDefault();
                });

                // 5. On input event: clear bad input or negative numbers
                input.addEventListener('input', () => {
                    if (input.validity && input.validity.badInput) {
                        input.value = '';
                        return;
                    }
                    if (input.value !== '') {
                        const val = parseFloat(input.value);
                        if (isNaN(val) || val < 0) {
                            input.value = '';
                        }
                    }
                });
            }

            // Input Event Listeners
            [costInp, sellPriceInp, shippingInp].forEach(inp => {
                if (inp) restrictToPositiveNumbers(inp);
            });
            costInp.addEventListener('input', calculate);
            sellPriceInp.addEventListener('input', calculate);
            shippingInp.addEventListener('input', calculate);
            categorySelect.addEventListener('change', calculate);

            // 1-Click Auto-Fill Handler
            container.querySelector('#sc-scrapeBtn').addEventListener('click', () => {
                const refreshed = scrapeCurrentListing();

                if (refreshed && refreshed.isHomePageOrSearch) {
                    showToast(`👉 Not on a product page. Please click on a product to open its page first.`, 'seller-calc-status-warn');
                    return;
                }

                if (refreshed && refreshed.isProductPage && refreshed.price > 0) {
                    currentData = refreshed;
                    const floatPrice = parseFloat(refreshed.price);

                    // Insert into #sc-sellPrice and dispatch 'input' event so calculations update immediately
                    sellPriceInp.value = floatPrice.toFixed(2);
                    sellPriceInp.dispatchEvent(new Event('input', { bubbles: true }));

                    // Also check for #sellPrice on the document if present and dispatch 'input'
                    const hostSellPrice = document.getElementById('sellPrice');
                    if (hostSellPrice && hostSellPrice !== sellPriceInp) {
                        hostSellPrice.value = floatPrice.toFixed(2);
                        hostSellPrice.dispatchEvent(new Event('input', { bubbles: true }));
                    }

                    shippingInp.value = refreshed.shipping.toFixed(2);
                    shippingInp.dispatchEvent(new Event('input', { bubbles: true }));

                    categorySelect.value = refreshed.category || 'general';
                    categorySelect.dispatchEvent(new Event('change', { bubbles: true }));

                    const banner = container.querySelector('#sc-scrapedBanner');
                    if (banner) {
                        banner.style.display = 'flex';
                        container.querySelector('#sc-scrapedTitle').textContent = refreshed.title;
                        container.querySelector('#sc-scrapedPlatform').textContent = refreshed.platform;
                    }
                    showToast(`✨ Auto-filled listing data from ${refreshed.platform}!`);
                    calculate();
                } else {
                    showToast('👉 Please click on a product to open its page to calculate fees.', 'seller-calc-status-warn');
                }
            });

            // Navigation
            function showView(target) {
                currentActiveView = target;
                [viewMain, viewAmazon, viewEbay, viewPoshmark, viewWalmart, viewEtsy, viewSourcing, viewSettings, viewSupport].forEach(v => {
                    if (v) v.style.display = v === target ? 'block' : 'none';
                });
                updateRatingBanner();
            }

            // Amazon Revenue Calculator State & Logic
            let amzMode = 'fba'; // 'fba' | 'fbm'
            let amzSeason = 'jan_sep'; // 'jan_sep' | 'oct_dec'
            let manualFbaFee = null;
            let manualStoragePerUnit = null;

            const amzModeFbaBtn = container.querySelector('#sc-amzModeFbaBtn');
            const amzModeFbmBtn = container.querySelector('#sc-amzModeFbmBtn');
            const amzModeSubtitle = container.querySelector('#sc-amzModeSubtitle');
            const amzSizeTierBadge = container.querySelector('#sc-amzSizeTierBadge');
            const amzCategorySel = container.querySelector('#sc-amzCategory');
            const amzItemPriceInp = container.querySelector('#sc-amzItemPrice');
            const amzShipChargeField = container.querySelector('#sc-amzShipChargeField');
            const amzShipChargeInp = container.querySelector('#sc-amzShipCharge');
            const amzCogsFbaWrap = container.querySelector('#sc-amzCogsFbaWrap');
            const amzCostInp = container.querySelector('#sc-amzCost');
            const amzFbmCogsSalesRow = container.querySelector('#sc-amzFbmCogsSalesRow');
            const amzCostFbmInp = container.querySelector('#sc-amzCostFbm');
            const amzSalesPriceDisplay = container.querySelector('#sc-amzSalesPriceDisplay');
            const amzPackageSection = container.querySelector('#sc-amzPackageSection');
            const amzDimLInp = container.querySelector('#sc-amzDimL');
            const amzDimWInp = container.querySelector('#sc-amzDimW');
            const amzDimHInp = container.querySelector('#sc-amzDimH');
            const amzDimUnitSel = container.querySelector('#sc-amzDimUnit');
            const amzWeightInp = container.querySelector('#sc-amzWeight');
            const amzWeightUnitSel = container.querySelector('#sc-amzWeightUnit');
            const amzEstSalesInp = container.querySelector('#sc-amzEstSales');
            const amzIndividualPlanChk = container.querySelector('#sc-amzIndividualPlan');
            const amzFbaCostsCard = container.querySelector('#sc-amzFbaCostsCard');
            const amzFbmCostsCard = container.querySelector('#sc-amzFbmCostsCard');
            const amzFbaFeeInp = container.querySelector('#sc-amzFbaFeeInput');
            const amzResetFbaBtn = container.querySelector('#sc-amzResetFbaBtn');
            const amzSeasonOffPeakBtn = container.querySelector('#sc-amzSeasonOffPeak');
            const amzSeasonPeakBtn = container.querySelector('#sc-amzSeasonPeak');
            const amzStorageInp = container.querySelector('#sc-amzStorageInput');
            const amzResetStorageBtn = container.querySelector('#sc-amzResetStorageBtn');
            const amzAvgInventoryInp = container.querySelector('#sc-amzAvgInventory');
            const amzInboundCostInp = container.querySelector('#sc-amzInboundCost');
            const amzFbmFulfillInp = container.querySelector('#sc-amzFbmFulfillCost');
            const amzFbmStorageInp = container.querySelector('#sc-amzFbmStorageCost');
            const amzFbmEstSalesInp = container.querySelector('#sc-amzFbmEstSales');

            [
                amzItemPriceInp, amzShipChargeInp, amzCostInp, amzCostFbmInp,
                amzDimLInp, amzDimWInp, amzDimHInp, amzWeightInp, amzEstSalesInp,
                amzFbaFeeInp, amzStorageInp, amzAvgInventoryInp, amzInboundCostInp,
                amzFbmFulfillInp, amzFbmStorageInp, amzFbmEstSalesInp
            ].forEach(inp => {
                if (inp) restrictToPositiveNumbers(inp);
            });

            function formatAmzMoney(val) {
                const n = Number(val) || 0;
                return n < 0 ? `-$${Math.abs(n).toFixed(2)}` : `$${n.toFixed(2)}`;
            }

            function setAmzFulfillmentMode(mode) {
                amzMode = mode === 'fbm' ? 'fbm' : 'fba';
                const isFba = amzMode === 'fba';

                if (amzModeFbaBtn) amzModeFbaBtn.className = `seller-calc-toggle-pill ${isFba ? 'active-fba' : ''}`;
                if (amzModeFbmBtn) amzModeFbmBtn.className = `seller-calc-toggle-pill ${!isFba ? 'active-fbm' : ''}`;
                if (amzModeSubtitle) {
                    amzModeSubtitle.textContent = isFba ? '📦 Amazon Fulfillment (FBA)' : '🚚 Your Fulfillment (FBM)';
                    amzModeSubtitle.style.color = isFba ? '#fb923c' : '#38bdf8';
                }
                if (amzSizeTierBadge) amzSizeTierBadge.style.display = isFba ? 'inline-block' : 'none';
                if (amzShipChargeField) amzShipChargeField.style.display = isFba ? 'none' : 'block';
                if (amzCogsFbaWrap) amzCogsFbaWrap.style.display = isFba ? 'block' : 'none';
                if (amzFbmCogsSalesRow) amzFbmCogsSalesRow.style.display = isFba ? 'none' : 'grid';
                if (amzPackageSection) amzPackageSection.style.display = isFba ? 'block' : 'none';
                if (amzFbaCostsCard) amzFbaCostsCard.style.display = isFba ? 'block' : 'none';
                if (amzFbmCostsCard) amzFbmCostsCard.style.display = isFba ? 'none' : 'block';

                calculateAmazonRev();
            }

            function calculateAmazonRev() {
                if (!viewAmazon) return;

                const catId = amzCategorySel ? amzCategorySel.value : 'home_kitchen';
                const itemPrice = Math.max(0, parseFloat(amzItemPriceInp.value) || 0);
                const shipCharge = Math.max(0, parseFloat(amzShipChargeInp.value) || 0);
                const cogs = Math.max(0, parseFloat(amzMode === 'fba' ? amzCostInp.value : amzCostFbmInp.value) || 0);
                const fixedFee = (amzIndividualPlanChk && amzIndividualPlanChk.checked && itemPrice > 0) ? 0.99 : 0;

                // Dimensions & Weight normalized to inches / lb
                const dimFactor = (amzDimUnitSel && amzDimUnitSel.value === 'cm') ? (1 / 2.54) : 1;
                const lenIn = (Math.max(0.1, parseFloat(amzDimLInp.value) || 10)) * dimFactor;
                const widIn = (Math.max(0.1, parseFloat(amzDimWInp.value) || 8)) * dimFactor;
                const hgtIn = (Math.max(0.1, parseFloat(amzDimHInp.value) || 4)) * dimFactor;

                const rawWt = Math.max(0.05, parseFloat(amzWeightInp.value) || 1.5);
                const wtUnit = amzWeightUnitSel ? amzWeightUnitSel.value : 'lb';
                const weightLb = wtUnit === 'oz' ? (rawWt / 16) : (wtUnit === 'kg' ? (rawWt * 2.20462) : rawWt);

                const sizeInfo = classifyAmazonSizeTier(lenIn, widIn, hgtIn, weightLb);
                if (amzSizeTierBadge) amzSizeTierBadge.textContent = sizeInfo.tierLabel;
                const shipWtHint = container.querySelector('#sc-amzShipWeightHint');
                if (shipWtHint) shipWtHint.textContent = `(${sizeInfo.shippingWeightLb.toFixed(2)} lb)`;
                const cuFtHint = container.querySelector('#sc-amzCuFtHint');
                if (cuFtHint) cuFtHint.textContent = sizeInfo.cubicFeet.toFixed(2);

                // FBA Math
                const fbaRef = calculateAmazonReferralFee(itemPrice, catId);
                const fbaAmazonFees = fbaRef.referralFee + (itemPrice > 0 ? fixedFee + fbaRef.vcf : 0);

                const autoFbaFee = itemPrice > 0 ? estimateAmazonFbaFee(sizeInfo, itemPrice, amzSeason) : 0;
                const fbaFulfillFee = manualFbaFee !== null ? manualFbaFee : autoFbaFee;
                if (manualFbaFee === null && amzFbaFeeInp && document.activeElement !== amzFbaFeeInp) {
                    amzFbaFeeInp.value = autoFbaFee > 0 ? autoFbaFee.toFixed(2) : '0.00';
                }
                if (amzResetFbaBtn) amzResetFbaBtn.style.display = manualFbaFee !== null ? 'inline-block' : 'none';

                const autoMonthlyStorage = estimateAmazonStorageCost(sizeInfo, amzSeason);
                const monthlyStoragePerUnit = manualStoragePerUnit !== null ? manualStoragePerUnit : autoMonthlyStorage;
                if (manualStoragePerUnit === null && amzStorageInp && document.activeElement !== amzStorageInp) {
                    amzStorageInp.value = autoMonthlyStorage.toFixed(2);
                }
                if (amzResetStorageBtn) amzResetStorageBtn.style.display = manualStoragePerUnit !== null ? 'inline-block' : 'none';

                const avgInv = Math.max(1, parseFloat(amzAvgInventoryInp.value) || 1);
                const estFbaSales = Math.max(1, parseFloat(amzEstSalesInp.value) || 1);
                const fbaStoragePerUnitSold = monthlyStoragePerUnit * (avgInv / estFbaSales);
                const fbaInbound = Math.max(0, parseFloat(amzInboundCostInp.value) || 0);
                const fbaOpsTotal = fbaFulfillFee + fbaStoragePerUnitSold + fbaInbound;
                const fbaTotalCostPerUnit = cogs + fbaAmazonFees + fbaOpsTotal;
                const fbaNetProfit = itemPrice - fbaTotalCostPerUnit;
                const fbaNetMargin = itemPrice > 0 ? (fbaNetProfit / itemPrice) * 100 : 0;
                const fbaRoi = cogs > 0 ? (fbaNetProfit / cogs) * 100 : null;

                // FBM Math
                const fbmSalesPrice = itemPrice + shipCharge;
                if (amzSalesPriceDisplay) amzSalesPriceDisplay.textContent = formatAmzMoney(fbmSalesPrice);
                const fbmRef = calculateAmazonReferralFee(fbmSalesPrice, catId);
                const fbmAmazonFees = fbmRef.referralFee + (fbmSalesPrice > 0 ? fixedFee + fbmRef.vcf : 0);
                const fbmFulfill = Math.max(0, parseFloat(amzFbmFulfillInp.value) || 0);
                const fbmStorage = Math.max(0, parseFloat(amzFbmStorageInp.value) || 0);
                const estFbmSales = Math.max(1, parseFloat(amzFbmEstSalesInp.value) || 1);
                const fbmOpsTotal = fbmFulfill + fbmStorage;
                const fbmTotalCostPerUnit = cogs + fbmAmazonFees + fbmOpsTotal;
                const fbmNetProfit = fbmSalesPrice - fbmTotalCostPerUnit;
                const fbmNetMargin = fbmSalesPrice > 0 ? (fbmNetProfit / fbmSalesPrice) * 100 : 0;
                const fbmRoi = cogs > 0 ? (fbmNetProfit / cogs) * 100 : null;

                // Display Active Mode Values
                const isFba = amzMode === 'fba';
                const activeRef = isFba ? fbaRef : fbmRef;
                const activeAmazonFees = isFba ? fbaAmazonFees : fbmAmazonFees;
                const activeCostPerUnit = isFba ? fbaTotalCostPerUnit : fbmTotalCostPerUnit;
                const activeProfit = isFba ? fbaNetProfit : fbmNetProfit;
                const activeMargin = isFba ? fbaNetMargin : fbmNetMargin;
                const activeRoi = isFba ? fbaRoi : fbmRoi;
                const activeSalesUnits = isFba ? estFbaSales : estFbmSales;
                const activeRevenue = isFba ? itemPrice : fbmSalesPrice;

                const refLabelEl = container.querySelector('#sc-amzReferralLabel');
                if (refLabelEl) {
                    const pctStr = activeRevenue > 0 ? `${activeRef.effectiveRatePct.toFixed(1)}%` : '';
                    refLabelEl.textContent = pctStr ? `Referral Fee (${pctStr})` : 'Referral Fee';
                }
                container.querySelector('#sc-amzReferralFee').textContent = formatAmzMoney(activeRef.referralFee);
                container.querySelector('#sc-amzFixedFee').textContent = formatAmzMoney(activeRevenue > 0 ? fixedFee : 0);
                container.querySelector('#sc-amzVarClosingFee').textContent = formatAmzMoney(activeRevenue > 0 ? activeRef.vcf : 0);
                container.querySelector('#sc-amzTotalFees').textContent = formatAmzMoney(activeAmazonFees);

                if (isFba) {
                    container.querySelector('#sc-amzStoragePerUnit').textContent = `${formatAmzMoney(fbaStoragePerUnitSold)} / sold`;
                    container.querySelector('#sc-amzFbaOpsTotal').textContent = formatAmzMoney(fbaOpsTotal);
                } else {
                    container.querySelector('#sc-amzFbmOpsTotal').textContent = formatAmzMoney(fbmOpsTotal);
                }

                container.querySelector('#sc-amzCostPerUnit').textContent = formatAmzMoney(activeCostPerUnit);
                const profitEl = container.querySelector('#sc-amzNetProfit');
                profitEl.textContent = formatAmzMoney(activeProfit);
                profitEl.style.color = activeProfit < 0 ? '#ef4444' : (activeProfit > 0 ? '#4ade80' : '#f8fafc');

                const marginEl = container.querySelector('#sc-amzNetMargin');
                marginEl.textContent = `${activeMargin.toFixed(1)}%`;
                marginEl.style.color = activeMargin < 0 ? '#ef4444' : (activeMargin > 0 ? '#4ade80' : '#f8fafc');

                const roiLabelEl = container.querySelector('#sc-amzRoiOrTotalLabel');
                const roiValEl = container.querySelector('#sc-amzRoiVal');
                if (activeSalesUnits > 1) {
                    roiLabelEl.textContent = `Est. (${activeSalesUnits}u)`;
                    const totalProf = activeProfit * activeSalesUnits;
                    roiValEl.textContent = formatAmzMoney(totalProf);
                    roiValEl.style.color = totalProf < 0 ? '#ef4444' : '#4ade80';
                } else {
                    roiLabelEl.textContent = 'ROI';
                    roiValEl.textContent = activeRoi !== null ? `${activeRoi.toFixed(0)}%` : '-';
                    roiValEl.style.color = activeRoi !== null ? (activeRoi < 0 ? '#ef4444' : '#4ade80') : '#94a3b8';
                }
            }

            const amazonRevBtn = container.querySelector('#sc-amazonRevBtn');
            if (amazonRevBtn) {
                amazonRevBtn.addEventListener('click', () => {
                    const fresh = scrapeCurrentListing();
                    if (fresh && fresh.isProductPage) {
                        currentData = { ...currentData, ...fresh };
                    }
                    const currentSell = parseFloat(sellPriceInp.value) || currentData.price || 0;
                    const currentCost = parseFloat(costInp.value) || 0;
                    if (amzItemPriceInp) amzItemPriceInp.value = currentSell > 0 ? currentSell.toFixed(2) : '';
                    if (amzCostInp) amzCostInp.value = currentCost > 0 ? currentCost.toFixed(2) : '';
                    if (amzCostFbmInp) amzCostFbmInp.value = currentCost > 0 ? currentCost.toFixed(2) : '';

                    if (amzCategorySel && currentData.amazonCategory) {
                        amzCategorySel.value = currentData.amazonCategory;
                    }
                    if (currentData.amazonSpecs) {
                        const sp = currentData.amazonSpecs;
                        if (amzDimLInp) amzDimLInp.value = sp.length;
                        if (amzDimWInp) amzDimWInp.value = sp.width;
                        if (amzDimHInp) amzDimHInp.value = sp.height;
                        if (amzDimUnitSel) amzDimUnitSel.value = sp.dimUnit || 'in';
                        if (amzWeightInp) amzWeightInp.value = sp.weight;
                        if (amzWeightUnitSel) amzWeightUnitSel.value = sp.weightUnit || 'lb';
                    }
                    manualFbaFee = null;
                    manualStoragePerUnit = null;
                    showView(viewAmazon);
                    setAmzFulfillmentMode(amzMode);
                });
            }

            const backFromAmazonBtn = container.querySelector('#sc-backFromAmazonBtn');
            if (backFromAmazonBtn) {
                backFromAmazonBtn.addEventListener('click', () => {
                    returnToMainView();
                });
            }

            if (amzModeFbaBtn) amzModeFbaBtn.addEventListener('click', () => setAmzFulfillmentMode('fba'));
            if (amzModeFbmBtn) amzModeFbmBtn.addEventListener('click', () => setAmzFulfillmentMode('fbm'));

            if (amzSeasonOffPeakBtn) {
                amzSeasonOffPeakBtn.addEventListener('click', () => {
                    amzSeason = 'jan_sep';
                    amzSeasonOffPeakBtn.classList.add('active');
                    if (amzSeasonPeakBtn) amzSeasonPeakBtn.classList.remove('active');
                    calculateAmazonRev();
                });
            }
            if (amzSeasonPeakBtn) {
                amzSeasonPeakBtn.addEventListener('click', () => {
                    amzSeason = 'oct_dec';
                    amzSeasonPeakBtn.classList.add('active');
                    if (amzSeasonOffPeakBtn) amzSeasonOffPeakBtn.classList.remove('active');
                    calculateAmazonRev();
                });
            }

            if (amzCostInp) {
                amzCostInp.addEventListener('input', () => {
                    if (amzCostFbmInp) amzCostFbmInp.value = amzCostInp.value;
                    calculateAmazonRev();
                });
            }
            if (amzCostFbmInp) {
                amzCostFbmInp.addEventListener('input', () => {
                    if (amzCostInp) amzCostInp.value = amzCostFbmInp.value;
                    calculateAmazonRev();
                });
            }
            if (amzFbaFeeInp) {
                amzFbaFeeInp.addEventListener('input', () => {
                    const parsed = parseFloat(amzFbaFeeInp.value);
                    manualFbaFee = isNaN(parsed) ? 0 : Math.max(0, parsed);
                    calculateAmazonRev();
                });
            }
            if (amzResetFbaBtn) {
                amzResetFbaBtn.addEventListener('click', () => {
                    manualFbaFee = null;
                    calculateAmazonRev();
                });
            }
            if (amzStorageInp) {
                amzStorageInp.addEventListener('input', () => {
                    const parsed = parseFloat(amzStorageInp.value);
                    manualStoragePerUnit = isNaN(parsed) ? 0 : Math.max(0, parsed);
                    calculateAmazonRev();
                });
            }
            if (amzResetStorageBtn) {
                amzResetStorageBtn.addEventListener('click', () => {
                    manualStoragePerUnit = null;
                    calculateAmazonRev();
                });
            }

            [
                amzCategorySel, amzItemPriceInp, amzShipChargeInp,
                amzDimLInp, amzDimWInp, amzDimHInp, amzDimUnitSel,
                amzWeightInp, amzWeightUnitSel, amzEstSalesInp,
                amzIndividualPlanChk, amzAvgInventoryInp, amzInboundCostInp,
                amzFbmFulfillInp, amzFbmStorageInp, amzFbmEstSalesInp
            ].forEach(el => {
                if (!el) return;
                el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', calculateAmazonRev);
            });

            // eBay Fee & Profit Calculator State & Logic
            const ebItemPriceInp = container.querySelector('#sc-ebItemPrice');
            const ebShipPriceInp = container.querySelector('#sc-ebShipPrice');
            const ebItemCostInp = container.querySelector('#sc-ebItemCost');
            const ebShipCostInp = container.querySelector('#sc-ebShipCost');
            const ebOtherCostInp = container.querySelector('#sc-ebOtherCost');
            const ebSiteSel = container.querySelector('#sc-ebSite');
            const ebSellerTypeSel = container.querySelector('#sc-ebSellerType');
            const ebCategorySel = container.querySelector('#sc-ebCategory');
            const ebBuyerLocSel = container.querySelector('#sc-ebBuyerLoc');
            const ebPromotedPctInp = container.querySelector('#sc-ebPromotedPct');
            const ebSalesTaxInp = container.querySelector('#sc-ebSalesTax');
            const ebTopRatedChk = container.querySelector('#sc-ebTopRated');

            [
                ebItemPriceInp, ebShipPriceInp, ebItemCostInp, ebShipCostInp,
                ebOtherCostInp, ebPromotedPctInp, ebSalesTaxInp
            ].forEach(inp => {
                if (inp) restrictToPositiveNumbers(inp);
            });

            function formatEbayMoney(val, sym) {
                const n = Number(val) || 0;
                return n < 0 ? `-${sym}${Math.abs(n).toFixed(2)}` : `${sym}${n.toFixed(2)}`;
            }

            function calculateEbayRev() {
                if (!viewEbay) return;
                const siteId = ebSiteSel ? ebSiteSel.value : 'ebay_us';
                const res = calculateEbayRevFees({
                    siteId,
                    sellerType: ebSellerTypeSel ? ebSellerTypeSel.value : 'nostore',
                    categoryId: ebCategorySel ? ebCategorySel.value : 'most',
                    buyerLocation: ebBuyerLocSel ? ebBuyerLocSel.value : 'domestic',
                    itemPrice: ebItemPriceInp ? parseFloat(ebItemPriceInp.value) || 0 : 0,
                    shipPrice: ebShipPriceInp ? parseFloat(ebShipPriceInp.value) || 0 : 0,
                    itemCost: ebItemCostInp ? parseFloat(ebItemCostInp.value) || 0 : 0,
                    shipCost: ebShipCostInp ? parseFloat(ebShipCostInp.value) || 0 : 0,
                    otherCost: ebOtherCostInp ? parseFloat(ebOtherCostInp.value) || 0 : 0,
                    promotedPct: ebPromotedPctInp ? parseFloat(ebPromotedPctInp.value) || 0 : 0,
                    salesTax: ebSalesTaxInp ? parseFloat(ebSalesTaxInp.value) || 0 : 0,
                    topRatedPlus: Boolean(ebTopRatedChk && ebTopRatedChk.checked)
                });

                const siteMeta = EBAY_SITES[siteId] || EBAY_SITES.ebay_us;
                const siteBadge = container.querySelector('#sc-ebSiteBadge');
                if (siteBadge) siteBadge.textContent = siteMeta.name;

                const sym = res.symbol;
                container.querySelector('#sc-ebHeaderFees').textContent = formatEbayMoney(res.totalFees, sym);
                container.querySelector('#sc-ebFvfLabel').textContent = `Final Value Fee (${res.effFvfPct.toFixed(2).replace(/\.00$/, '')}%)`;
                container.querySelector('#sc-ebFvfVal').textContent = formatEbayMoney(res.fvf, sym);
                container.querySelector('#sc-ebPerOrderVal').textContent = formatEbayMoney(res.perOrderFee, sym);

                const intlRow = container.querySelector('#sc-ebIntlRow');
                if (intlRow) {
                    intlRow.style.display = res.intlFee > 0 ? 'flex' : 'none';
                    container.querySelector('#sc-ebIntlVal').textContent = formatEbayMoney(res.intlFee, sym);
                }

                const promRow = container.querySelector('#sc-ebPromotedRow');
                if (promRow) {
                    promRow.style.display = res.promotedFee > 0 ? 'flex' : 'none';
                    container.querySelector('#sc-ebPromotedVal').textContent = formatEbayMoney(res.promotedFee, sym);
                }

                container.querySelector('#sc-ebTotalFeesVal').textContent = formatEbayMoney(res.totalFees, sym);
                container.querySelector('#sc-ebFeesPctSub').textContent = `${res.feePctOfSale.toFixed(1)}% of the sale`;
                container.querySelector('#sc-ebBreakEvenVal').textContent = formatEbayMoney(res.breakEvenPrice, sym);
                container.querySelector('#sc-ebExpensesVal').textContent = formatEbayMoney(res.expenses, sym);

                const profitEl = container.querySelector('#sc-ebProfitVal');
                profitEl.textContent = formatEbayMoney(res.profit, sym);
                profitEl.style.color = res.profit < 0 ? '#ef4444' : (res.profit > 0 ? '#4ade80' : '#f8fafc');

                const marginSub = container.querySelector('#sc-ebMarginSub');
                const roiPart = res.roiPct !== null ? ` • ${res.roiPct.toFixed(0)}% ROI` : '';
                marginSub.textContent = `${res.marginPct.toFixed(1)}% margin${roiPart}`;
                marginSub.style.color = res.profit < 0 ? '#fca5a5' : (res.profit > 0 ? '#86efac' : '#94a3b8');
            }

            const ebayRevBtn = container.querySelector('#sc-ebayRevBtn');
            if (ebayRevBtn) {
                ebayRevBtn.addEventListener('click', () => {
                    const fresh = scrapeCurrentListing();
                    if (fresh && fresh.isProductPage) {
                        currentData = { ...currentData, ...fresh };
                    }
                    const currentSell = parseFloat(sellPriceInp.value) || currentData.price || 0;
                    const currentCost = parseFloat(costInp.value) || 0;
                    const currentShip = parseFloat(shippingInp.value) || currentData.shipping || 0;

                    if (ebItemPriceInp) ebItemPriceInp.value = currentSell > 0 ? currentSell.toFixed(2) : '';
                    if (ebShipPriceInp) ebShipPriceInp.value = currentShip > 0 ? currentShip.toFixed(2) : '0.00';
                    if (ebItemCostInp) ebItemCostInp.value = currentCost > 0 ? currentCost.toFixed(2) : '';
                    if (ebCategorySel && currentData.ebayCategory) {
                        ebCategorySel.value = currentData.ebayCategory;
                    }
                    showView(viewEbay);
                    calculateEbayRev();
                });
            }

            const backFromEbayBtn = container.querySelector('#sc-backFromEbayBtn');
            if (backFromEbayBtn) {
                backFromEbayBtn.addEventListener('click', () => {
                    returnToMainView();
                });
            }

            [
                ebItemPriceInp, ebShipPriceInp, ebItemCostInp, ebShipCostInp,
                ebOtherCostInp, ebSiteSel, ebSellerTypeSel, ebCategorySel,
                ebBuyerLocSel, ebPromotedPctInp, ebSalesTaxInp, ebTopRatedChk
            ].forEach(el => {
                if (!el) return;
                el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', calculateEbayRev);
            });

            // Poshmark Fee & Profit Calculator State & Logic
            const pmSalePriceInp = container.querySelector('#sc-pmSalePrice');
            const pmCogsInp = container.querySelector('#sc-pmCogs');
            const pmOtherCostInp = container.querySelector('#sc-pmOtherCost');
            const pmPromotedSpendInp = container.querySelector('#sc-pmPromotedSpend');
            const pmShipDiscountPresetSel = container.querySelector('#sc-pmShipDiscountPreset');
            const pmCustomShipWrap = container.querySelector('#sc-pmCustomShipWrap');
            const pmCustomShipDiscInp = container.querySelector('#sc-pmCustomShipDisc');
            const pmOverweightTierSel = container.querySelector('#sc-pmOverweightTier');
            const pmRegionSel = container.querySelector('#sc-pmRegion');
            const pmTaxRateInp = container.querySelector('#sc-pmTaxRate');

            [
                pmSalePriceInp, pmCogsInp, pmOtherCostInp, pmPromotedSpendInp,
                pmCustomShipDiscInp, pmTaxRateInp
            ].forEach(inp => {
                if (inp) restrictToPositiveNumbers(inp);
            });

            function calculatePoshmarkRev() {
                if (!viewPoshmark) return;
                const regionId = pmRegionSel ? pmRegionSel.value : 'posh_us';
                const region = POSHMARK_REGIONS[regionId] || POSHMARK_REGIONS.posh_us;
                const sym = region.symbol;

                const preset = pmShipDiscountPresetSel ? pmShipDiscountPresetSel.value : 'none';
                if (pmCustomShipWrap) {
                    pmCustomShipWrap.style.display = preset === 'custom' ? 'block' : 'none';
                }
                let shipDiscount = 0;
                if (preset === 'otl') shipDiscount = region.otlShipDiscount;
                else if (preset === 'free') shipDiscount = region.stdShip;
                else if (preset === 'custom') shipDiscount = Math.max(0, parseFloat(pmCustomShipDiscInp.value) || 0);

                const overweightFee = pmOverweightTierSel ? Math.max(0, parseFloat(pmOverweightTierSel.value) || 0) : 0;

                const res = calculatePoshmarkRevFees({
                    regionId,
                    salePrice: pmSalePriceInp ? parseFloat(pmSalePriceInp.value) || 0 : 0,
                    cogs: pmCogsInp ? parseFloat(pmCogsInp.value) || 0 : 0,
                    otherCost: pmOtherCostInp ? parseFloat(pmOtherCostInp.value) || 0 : 0,
                    taxRatePct: pmTaxRateInp ? parseFloat(pmTaxRateInp.value) || 0 : 0,
                    shipDiscount,
                    overweightFee,
                    promotedSpend: pmPromotedSpendInp ? parseFloat(pmPromotedSpendInp.value) || 0 : 0
                });

                const siteBadge = container.querySelector('#sc-pmSiteBadge');
                if (siteBadge) siteBadge.textContent = region.badge;

                container.querySelector('#sc-pmShipOpsTotal').textContent = formatEbayMoney(shipDiscount + overweightFee, sym);
                container.querySelector('#sc-pmTaxesFeesTotal').textContent = formatEbayMoney(res.taxAmount + res.effectivePoshFee + shipDiscount + overweightFee, sym);
                container.querySelector('#sc-pmTaxAmount').textContent = formatEbayMoney(res.taxAmount, sym);
                container.querySelector('#sc-pmFeeVal').textContent = formatEbayMoney(res.poshmarkFee, sym);

                const shipDiscRow = container.querySelector('#sc-pmShipDiscRow');
                if (shipDiscRow) {
                    shipDiscRow.style.display = shipDiscount > 0 ? 'flex' : 'none';
                    container.querySelector('#sc-pmShipDiscVal').textContent = formatEbayMoney(shipDiscount, sym);
                }

                const overRow = container.querySelector('#sc-pmOverweightRow');
                if (overRow) {
                    overRow.style.display = overweightFee > 0 ? 'flex' : 'none';
                    container.querySelector('#sc-pmOverweightVal').textContent = formatEbayMoney(overweightFee, sym);
                }

                const feeNote = container.querySelector('#sc-pmFeeNote');
                if (feeNote) {
                    feeNote.textContent = `* Poshmark Fee: 20% if ${sym}${region.flatThreshold}+, ${sym}${region.flatFee.toFixed(2)} if under ${sym}${region.flatThreshold}`;
                }

                const profitEl = container.querySelector('#sc-pmNetProfit');
                profitEl.textContent = formatEbayMoney(res.netProfit, sym);
                profitEl.style.color = res.netProfit < 0 ? '#ef4444' : (res.netProfit > 0 ? '#4ade80' : '#f8fafc');

                const marginEl = container.querySelector('#sc-pmProfitMargin');
                marginEl.textContent = `${res.profitMarginPct.toFixed(1)}%`;
                marginEl.style.color = res.netProfit < 0 ? '#ef4444' : (res.netProfit > 0 ? '#4ade80' : '#f8fafc');

                const roiSub = container.querySelector('#sc-pmRoiSub');
                if (roiSub) {
                    roiSub.textContent = res.roiPct !== null ? `ROI: ${res.roiPct.toFixed(0)}%` : 'ROI: -';
                }

                const beSub = container.querySelector('#sc-pmBreakEvenSub');
                if (beSub) {
                    beSub.textContent = `Break-Even: ${formatEbayMoney(res.breakEvenPrice, sym)}`;
                }
            }

            const poshRevBtn = container.querySelector('#sc-poshRevBtn');
            if (poshRevBtn) {
                poshRevBtn.addEventListener('click', () => {
                    const fresh = scrapeCurrentListing();
                    if (fresh && fresh.isProductPage) {
                        currentData = { ...currentData, ...fresh };
                    }
                    const currentSell = parseFloat(sellPriceInp.value) || currentData.price || 0;
                    const currentCost = parseFloat(costInp.value) || 0;

                    if (pmSalePriceInp) pmSalePriceInp.value = currentSell > 0 ? currentSell.toFixed(2) : '';
                    if (pmCogsInp) pmCogsInp.value = currentCost > 0 ? currentCost.toFixed(2) : '';
                    if (pmRegionSel) {
                        const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
                        pmRegionSel.value = host.includes('poshmark.ca') ? 'posh_ca' : 'posh_us';
                    }
                    showView(viewPoshmark);
                    calculatePoshmarkRev();
                });
            }

            const backFromPoshBtn = container.querySelector('#sc-backFromPoshBtn');
            if (backFromPoshBtn) {
                backFromPoshBtn.addEventListener('click', () => {
                    returnToMainView();
                });
            }

            [
                pmSalePriceInp, pmCogsInp, pmOtherCostInp, pmPromotedSpendInp,
                pmShipDiscountPresetSel, pmCustomShipDiscInp, pmOverweightTierSel,
                pmRegionSel, pmTaxRateInp
            ].forEach(el => {
                if (!el) return;
                el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', calculatePoshmarkRev);
            });

            // Walmart Revenue Calculator State & Logic (WFS / FBM)
            let wmMode = 'wfs'; // 'wfs' | 'fbm'
            let manualWfsFee = null;

            const wmModeWfsBtn = container.querySelector('#sc-wmModeWfsBtn');
            const wmModeFbmBtn = container.querySelector('#sc-wmModeFbmBtn');
            const wmModeSubtitle = container.querySelector('#sc-wmModeSubtitle');
            const wmSizeTierBadge = container.querySelector('#sc-wmSizeTierBadge');
            const wmCategorySel = container.querySelector('#sc-wmCategory');
            const wmSellPriceInp = container.querySelector('#sc-wmSellPrice');
            const wmCogsInp = container.querySelector('#sc-wmCogs');
            const wmDimLInp = container.querySelector('#sc-wmDimL');
            const wmDimWInp = container.querySelector('#sc-wmDimW');
            const wmDimHInp = container.querySelector('#sc-wmDimH');
            const wmDimUnitSel = container.querySelector('#sc-wmDimUnit');
            const wmWeightInp = container.querySelector('#sc-wmWeight');
            const wmWeightUnitSel = container.querySelector('#sc-wmWeightUnit');
            const wmInboundCostInp = container.querySelector('#sc-wmInboundCost');
            const wmMonthsStorageInp = container.querySelector('#sc-wmMonthsStorage');
            const wmWfsApparelChk = container.querySelector('#sc-wmWfsApparel');
            const wmWfsHazmatChk = container.querySelector('#sc-wmWfsHazmat');
            const wmWfsQ4PeakChk = container.querySelector('#sc-wmWfsQ4Peak');
            const wmFbmShipCostInp = container.querySelector('#sc-wmFbmShipCost');
            const wmFbmShipChargeInp = container.querySelector('#sc-wmFbmShipCharge');
            const wmWfsInputsSection = container.querySelector('#sc-wmWfsInputsSection');
            const wmFbmInputsSection = container.querySelector('#sc-wmFbmInputsSection');
            const wmWfsBreakdownRows = container.querySelector('#sc-wmWfsBreakdownRows');
            const wmFbmBreakdownRows = container.querySelector('#sc-wmFbmBreakdownRows');
            const wmWfsFeeInp = container.querySelector('#sc-wmWfsFeeInput');
            const wmResetWfsBtn = container.querySelector('#sc-wmResetWfsBtn');

            [
                wmSellPriceInp, wmCogsInp, wmDimLInp, wmDimWInp, wmDimHInp,
                wmWeightInp, wmInboundCostInp, wmMonthsStorageInp,
                wmFbmShipCostInp, wmFbmShipChargeInp, wmWfsFeeInp
            ].forEach(inp => {
                if (inp) restrictToPositiveNumbers(inp);
            });

            function setWalmartMode(mode) {
                wmMode = mode === 'fbm' ? 'fbm' : 'wfs';
                const isWfs = wmMode === 'wfs';

                if (wmModeWfsBtn) wmModeWfsBtn.className = `seller-calc-toggle-pill ${isWfs ? 'active-wfs' : ''}`;
                if (wmModeFbmBtn) wmModeFbmBtn.className = `seller-calc-toggle-pill ${!isWfs ? 'active-fbm' : ''}`;
                if (wmModeSubtitle) {
                    wmModeSubtitle.textContent = isWfs ? '📦 WFS · Walmart Ships' : '🚚 FBM · You Ship';
                    wmModeSubtitle.style.color = isWfs ? '#38bdf8' : '#60a5fa';
                }
                if (wmSizeTierBadge) wmSizeTierBadge.style.display = isWfs ? 'inline-block' : 'none';
                if (wmWfsInputsSection) wmWfsInputsSection.style.display = isWfs ? 'block' : 'none';
                if (wmFbmInputsSection) wmFbmInputsSection.style.display = isWfs ? 'none' : 'block';
                if (wmWfsBreakdownRows) wmWfsBreakdownRows.style.display = isWfs ? 'block' : 'none';
                if (wmFbmBreakdownRows) wmFbmBreakdownRows.style.display = isWfs ? 'none' : 'block';
                const bdTitle = container.querySelector('#sc-wmBreakdownTitle');
                if (bdTitle) bdTitle.textContent = isWfs ? 'WFS Fee Breakdown' : 'FBM Fee Breakdown';

                calculateWalmartRev();
            }

            function calculateWalmartRev() {
                if (!viewWalmart) return;
                const isWfs = wmMode === 'wfs';
                const catId = wmCategorySel ? wmCategorySel.value : 'home_kitchen';
                const sellPrice = Math.max(0, parseFloat(wmSellPriceInp.value) || 0);
                const cogs = Math.max(0, parseFloat(wmCogsInp.value) || 0);
                const shipCharge = isWfs ? 0 : Math.max(0, parseFloat(wmFbmShipChargeInp.value) || 0);
                const totalRevenue = sellPrice + shipCharge;

                const ref = calculateWalmartReferralFee(totalRevenue, catId);
                container.querySelector('#sc-wmReferralLabel').textContent = totalRevenue > 0
                    ? `Referral Fee (${ref.effectiveRatePct.toFixed(1)}%)`
                    : 'Referral Fee';
                container.querySelector('#sc-wmReferralFee').textContent = formatAmzMoney(ref.referralFee);

                let totalCostPerUnit = 0;
                if (isWfs) {
                    const dimFactor = (wmDimUnitSel && wmDimUnitSel.value === 'cm') ? (1 / 2.54) : 1;
                    const lenIn = Math.max(0.1, parseFloat(wmDimLInp.value) || 8) * dimFactor;
                    const widIn = Math.max(0.1, parseFloat(wmDimWInp.value) || 6) * dimFactor;
                    const hgtIn = Math.max(0.1, parseFloat(wmDimHInp.value) || 4) * dimFactor;

                    const rawWt = Math.max(0.05, parseFloat(wmWeightInp.value) || 0.8);
                    const wtUnit = wmWeightUnitSel ? wmWeightUnitSel.value : 'lb';
                    const weightLb = wtUnit === 'oz' ? (rawWt / 16) : (wtUnit === 'kg' ? (rawWt * 2.20462) : rawWt);

                    const wfsInfo = classifyWalmartWfsSizeAndWeight(lenIn, widIn, hgtIn, weightLb);
                    if (wmSizeTierBadge) wmSizeTierBadge.textContent = `${wfsInfo.sizeTier} · ${wfsInfo.shippingWeightLb} lb`;
                    container.querySelector('#sc-wmShipWeightHint').textContent = `(${wfsInfo.shippingWeightLb} lb)`;
                    container.querySelector('#sc-wmCuFtHint').textContent = wfsInfo.cubicFeet.toFixed(2);

                    const autoWfsFee = sellPrice > 0 ? estimateWalmartWfsFee(wfsInfo, sellPrice, {
                        isApparel: Boolean(wmWfsApparelChk && wmWfsApparelChk.checked),
                        isHazmat: Boolean(wmWfsHazmatChk && wmWfsHazmatChk.checked)
                    }) : 0;

                    const wfsFee = manualWfsFee !== null ? manualWfsFee : autoWfsFee;
                    if (manualWfsFee === null && wmWfsFeeInp && document.activeElement !== wmWfsFeeInp) {
                        wmWfsFeeInp.value = autoWfsFee > 0 ? autoWfsFee.toFixed(2) : '0.00';
                    }
                    if (wmResetWfsBtn) wmResetWfsBtn.style.display = manualWfsFee !== null ? 'inline-block' : 'none';

                    const months = Math.max(0, parseFloat(wmMonthsStorageInp.value) || 0);
                    const isQ4 = Boolean(wmWfsQ4PeakChk && wmWfsQ4PeakChk.checked);
                    const storageCost = sellPrice > 0 ? estimateWalmartWfsStorage(wfsInfo, months, isQ4) : 0;
                    const inboundCost = Math.max(0, parseFloat(wmInboundCostInp.value) || 0);

                    container.querySelector('#sc-wmStorageFeeVal').textContent = formatAmzMoney(storageCost);
                    container.querySelector('#sc-wmInboundFeeVal').textContent = formatAmzMoney(inboundCost);

                    totalCostPerUnit = cogs + ref.referralFee + wfsFee + storageCost + inboundCost;
                } else {
                    const fbmShipCost = Math.max(0, parseFloat(wmFbmShipCostInp.value) || 0);
                    container.querySelector('#sc-wmFbmTotalSalesVal').textContent = formatAmzMoney(totalRevenue);
                    container.querySelector('#sc-wmFbmShipCostVal').textContent = formatAmzMoney(fbmShipCost);
                    totalCostPerUnit = cogs + ref.referralFee + fbmShipCost;
                }

                const netProfit = totalRevenue - totalCostPerUnit;
                const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
                const roi = cogs > 0 ? (netProfit / cogs) * 100 : null;

                container.querySelector('#sc-wmTotalCostVal').textContent = formatAmzMoney(totalCostPerUnit);
                container.querySelector('#sc-wmCostPerUnit').textContent = formatAmzMoney(totalCostPerUnit);

                const profitEl = container.querySelector('#sc-wmNetProfit');
                profitEl.textContent = formatAmzMoney(netProfit);
                profitEl.style.color = netProfit < 0 ? '#ef4444' : (netProfit > 0 ? '#4ade80' : '#f8fafc');

                const marginEl = container.querySelector('#sc-wmNetMargin');
                marginEl.textContent = `${netMargin.toFixed(1)}%`;
                marginEl.style.color = netMargin < 0 ? '#ef4444' : (netMargin > 0 ? '#4ade80' : '#f8fafc');

                const roiEl = container.querySelector('#sc-wmRoiVal');
                roiEl.textContent = roi !== null ? `${roi.toFixed(1)}%` : '-';
                roiEl.style.color = roi !== null ? (roi < 0 ? '#ef4444' : '#4ade80') : '#94a3b8';
            }

            const walmartRevBtn = container.querySelector('#sc-walmartRevBtn');
            if (walmartRevBtn) {
                walmartRevBtn.addEventListener('click', () => {
                    const fresh = scrapeCurrentListing();
                    if (fresh && fresh.isProductPage) {
                        currentData = { ...currentData, ...fresh };
                    }
                    const currentSell = parseFloat(sellPriceInp.value) || currentData.price || 0;
                    const currentCost = parseFloat(costInp.value) || 0;
                    if (wmSellPriceInp) wmSellPriceInp.value = currentSell > 0 ? currentSell.toFixed(2) : '';
                    if (wmCogsInp) wmCogsInp.value = currentCost > 0 ? currentCost.toFixed(2) : '';

                    if (wmCategorySel && currentData.walmartCategory) {
                        wmCategorySel.value = currentData.walmartCategory;
                        const catObj = getWalmartRevCategory(wmCategorySel.value);
                        if (wmWfsApparelChk) wmWfsApparelChk.checked = Boolean(catObj.isApparel);
                    }
                    if (currentData.walmartSpecs) {
                        const sp = currentData.walmartSpecs;
                        if (wmDimLInp) wmDimLInp.value = sp.length;
                        if (wmDimWInp) wmDimWInp.value = sp.width;
                        if (wmDimHInp) wmDimHInp.value = sp.height;
                        if (wmDimUnitSel) wmDimUnitSel.value = sp.dimUnit || 'in';
                        if (wmWeightInp) wmWeightInp.value = sp.weight;
                        if (wmWeightUnitSel) wmWeightUnitSel.value = sp.weightUnit || 'lb';
                    }
                    manualWfsFee = null;
                    showView(viewWalmart);
                    setWalmartMode(wmMode);
                });
            }

            const backFromWalmartBtn = container.querySelector('#sc-backFromWalmartBtn');
            if (backFromWalmartBtn) {
                backFromWalmartBtn.addEventListener('click', () => {
                    returnToMainView();
                });
            }

            if (wmModeWfsBtn) wmModeWfsBtn.addEventListener('click', () => setWalmartMode('wfs'));
            if (wmModeFbmBtn) wmModeFbmBtn.addEventListener('click', () => setWalmartMode('fbm'));

            if (wmCategorySel) {
                wmCategorySel.addEventListener('change', () => {
                    const catObj = getWalmartRevCategory(wmCategorySel.value);
                    if (wmWfsApparelChk) wmWfsApparelChk.checked = Boolean(catObj.isApparel);
                    calculateWalmartRev();
                });
            }
            if (wmWfsFeeInp) {
                wmWfsFeeInp.addEventListener('input', () => {
                    const parsed = parseFloat(wmWfsFeeInp.value);
                    manualWfsFee = isNaN(parsed) ? 0 : Math.max(0, parsed);
                    calculateWalmartRev();
                });
            }
            if (wmResetWfsBtn) {
                wmResetWfsBtn.addEventListener('click', () => {
                    manualWfsFee = null;
                    calculateWalmartRev();
                });
            }

            [
                wmSellPriceInp, wmCogsInp, wmDimLInp, wmDimWInp, wmDimHInp,
                wmDimUnitSel, wmWeightInp, wmWeightUnitSel, wmInboundCostInp,
                wmMonthsStorageInp, wmWfsApparelChk, wmWfsHazmatChk, wmWfsQ4PeakChk,
                wmFbmShipCostInp, wmFbmShipChargeInp
            ].forEach(el => {
                if (!el) return;
                el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', calculateWalmartRev);
            });

            // Etsy Revenue Calculator State & Logic
            let etDiscountType = 'amt'; // 'amt' | 'pct'
            const etSalePriceInp = container.querySelector('#sc-etSalePrice');
            const etShipChargedInp = container.querySelector('#sc-etShipCharged');
            const etDiscountValInp = container.querySelector('#sc-etDiscountVal');
            const etDiscDollarBtn = container.querySelector('#sc-etDiscDollarBtn');
            const etDiscPctBtn = container.querySelector('#sc-etDiscPctBtn');
            const etItemCostInp = container.querySelector('#sc-etItemCost');
            const etShipCostInp = container.querySelector('#sc-etShipCost');
            const etOtherCostInp = container.querySelector('#sc-etOtherCost');
            const etAdSpendInp = container.querySelector('#sc-etAdSpend');
            const etCountrySel = container.querySelector('#sc-etCountry');
            const etSalesTaxInp = container.querySelector('#sc-etSalesTax');
            const etOffsiteAdsSel = container.querySelector('#sc-etOffsiteAds');

            [
                etSalePriceInp, etShipChargedInp, etDiscountValInp,
                etItemCostInp, etShipCostInp, etOtherCostInp, etAdSpendInp, etSalesTaxInp
            ].forEach(inp => {
                if (inp) restrictToPositiveNumbers(inp);
            });

            function calculateEtsyRev() {
                if (!viewEtsy) return;
                const countryId = etCountrySel ? etCountrySel.value : 'us';
                const offsiteRate = etOffsiteAdsSel ? parseFloat(etOffsiteAdsSel.value) || 0 : 0;

                const res = calculateEtsyRevFees({
                    countryId,
                    salePrice: etSalePriceInp ? parseFloat(etSalePriceInp.value) || 0 : 0,
                    shipCharged: etShipChargedInp ? parseFloat(etShipChargedInp.value) || 0 : 0,
                    discountVal: etDiscountValInp ? parseFloat(etDiscountValInp.value) || 0 : 0,
                    discountType: etDiscountType,
                    itemCost: etItemCostInp ? parseFloat(etItemCostInp.value) || 0 : 0,
                    shipCost: etShipCostInp ? parseFloat(etShipCostInp.value) || 0 : 0,
                    otherCost: etOtherCostInp ? parseFloat(etOtherCostInp.value) || 0 : 0,
                    etsyAdSpend: etAdSpendInp ? parseFloat(etAdSpendInp.value) || 0 : 0,
                    salesTax: etSalesTaxInp ? parseFloat(etSalesTaxInp.value) || 0 : 0,
                    offsiteRate
                });

                const sym = res.symbol;
                const countryBadge = container.querySelector('#sc-etCountryBadge');
                if (countryBadge) countryBadge.textContent = res.country.name;

                container.querySelector('#sc-etHeaderFees').textContent = formatEbayMoney(res.totalEtsyFees, sym);
                container.querySelector('#sc-etListingFeeVal').textContent = formatEbayMoney(res.listingFee, sym);
                container.querySelector('#sc-etTxFeeVal').textContent = formatEbayMoney(res.transactionFee, sym);

                const procPctStr = (res.country.procRate * 100).toFixed(0);
                container.querySelector('#sc-etProcFeeLabel').textContent = `Payment Processing (${procPctStr}% + ${sym}${res.country.procFixed.toFixed(2)})`;
                container.querySelector('#sc-etProcFeeVal').textContent = formatEbayMoney(res.paymentProcessingFee, sym);

                const regRow = container.querySelector('#sc-etRegRow');
                if (regRow) {
                    regRow.style.display = res.country.regRate > 0 ? 'flex' : 'none';
                    container.querySelector('#sc-etRegLabel').textContent = `Regulatory Operating Fee (${(res.country.regRate * 100).toFixed(2)}%)`;
                    container.querySelector('#sc-etRegFeeVal').textContent = formatEbayMoney(res.regulatoryFee, sym);
                }

                const offsiteRow = container.querySelector('#sc-etOffsiteRow');
                if (offsiteRow) {
                    offsiteRow.style.display = offsiteRate > 0 ? 'flex' : 'none';
                    container.querySelector('#sc-etOffsiteLabel').textContent = `Offsite Ads Fee (${(offsiteRate * 100).toFixed(0)}%)`;
                    container.querySelector('#sc-etOffsiteFeeVal').textContent = formatEbayMoney(res.offsiteAdsFee, sym);
                }

                container.querySelector('#sc-etTotalFeesVal').textContent = formatEbayMoney(res.totalEtsyFees, sym);

                const profitEl = container.querySelector('#sc-etNetProfitVal');
                profitEl.textContent = formatEbayMoney(res.netProfit, sym);
                profitEl.style.color = res.netProfit < 0 ? '#ef4444' : (res.netProfit > 0 ? '#4ade80' : '#f8fafc');

                const marginEl = container.querySelector('#sc-etMarginVal');
                marginEl.textContent = `${res.marginPct.toFixed(1)}%`;
                marginEl.style.color = res.marginPct < 0 ? '#ef4444' : (res.marginPct > 0 ? '#4ade80' : '#f8fafc');

                const roiEl = container.querySelector('#sc-etRoiVal');
                roiEl.textContent = res.roiPct !== null ? `${res.roiPct.toFixed(1)}%` : '-';
                roiEl.style.color = res.roiPct !== null ? (res.roiPct < 0 ? '#ef4444' : '#4ade80') : '#94a3b8';
            }

            const etsyRevBtn = container.querySelector('#sc-etsyRevBtn');
            if (etsyRevBtn) {
                etsyRevBtn.addEventListener('click', () => {
                    const fresh = scrapeCurrentListing();
                    if (fresh && fresh.isProductPage) {
                        currentData = { ...currentData, ...fresh };
                    }
                    const currentSell = parseFloat(sellPriceInp.value) || currentData.price || 0;
                    const currentCost = parseFloat(costInp.value) || 0;
                    const currentShip = parseFloat(shippingInp.value) || currentData.shipping || 0;

                    if (etSalePriceInp) etSalePriceInp.value = currentSell > 0 ? currentSell.toFixed(2) : '';
                    if (etShipChargedInp) etShipChargedInp.value = currentShip > 0 ? currentShip.toFixed(2) : '0.00';
                    if (etItemCostInp) etItemCostInp.value = currentCost > 0 ? currentCost.toFixed(2) : '';

                    showView(viewEtsy);
                    calculateEtsyRev();
                });
            }

            const backFromEtsyBtn = container.querySelector('#sc-backFromEtsyBtn');
            if (backFromEtsyBtn) {
                backFromEtsyBtn.addEventListener('click', () => {
                    returnToMainView();
                });
            }

            if (etDiscDollarBtn) {
                etDiscDollarBtn.addEventListener('click', () => {
                    etDiscountType = 'amt';
                    etDiscDollarBtn.classList.add('active');
                    if (etDiscPctBtn) etDiscPctBtn.classList.remove('active');
                    calculateEtsyRev();
                });
            }
            if (etDiscPctBtn) {
                etDiscPctBtn.addEventListener('click', () => {
                    etDiscountType = 'pct';
                    etDiscPctBtn.classList.add('active');
                    if (etDiscDollarBtn) etDiscDollarBtn.classList.remove('active');
                    calculateEtsyRev();
                });
            }

            [
                etSalePriceInp, etShipChargedInp, etDiscountValInp,
                etItemCostInp, etShipCostInp, etOtherCostInp, etAdSpendInp,
                etCountrySel, etSalesTaxInp, etOffsiteAdsSel
            ].forEach(el => {
                if (!el) return;
                el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', calculateEtsyRev);
            });

            const openSourcingView = () => {
                showView(viewSourcing);
                renderSourcingList();
            };

            const returnToMainView = () => {
                showView(viewMain);
                const count = getSourcingList().length;
                container.querySelector('#sc-headerListCount').textContent = count;
                container.querySelector('#sc-sourcingBadge').textContent = `${count}/50`;
                calculate();
            };

            container.querySelector('#sc-headerListBtn').addEventListener('click', openSourcingView);
            container.querySelector('#sc-openSourcingBtn').addEventListener('click', openSourcingView);
            container.querySelector('#sc-backFromListBtn').addEventListener('click', returnToMainView);

            container.querySelector('#sc-toSettingsBtn').addEventListener('click', () => {
                showView(viewSettings);
                renderStoresSettings();
            });
            container.querySelector('#sc-backFromSettingsBtn').addEventListener('click', returnToMainView);

            container.querySelector('#sc-toSupportBtn').addEventListener('click', () => {
                showView(viewSupport);
            });
            container.querySelector('#sc-backFromSupportBtn').addEventListener('click', returnToMainView);

            const copyEmailBtn = container.querySelector('#sc-copyEmailBtn');
            let copyResetTimer;
            if (copyEmailBtn) {
                copyEmailBtn.addEventListener('click', async () => {
                    const email = 'qualityservicewarehouse@gmail.com';
                    let copied = false;
                    try {
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                            await navigator.clipboard.writeText(email);
                            copied = true;
                        }
                    } catch (e) { }

                    if (!copied) {
                        try {
                            const temp = document.createElement('textarea');
                            temp.value = email;
                            temp.setAttribute('readonly', '');
                            temp.style.position = 'fixed';
                            temp.style.opacity = '0';
                            document.body.appendChild(temp);
                            temp.select();
                            copied = document.execCommand('copy');
                            temp.remove();
                        } catch (e) { }
                    }

                    if (copied) {
                        clearTimeout(copyResetTimer);
                        copyEmailBtn.textContent = '✅ Copied!';
                        copyEmailBtn.classList.add('copied');
                        copyResetTimer = setTimeout(() => {
                            copyEmailBtn.textContent = '📋 Copy Email';
                            copyEmailBtn.classList.remove('copied');
                        }, 2000);
                    }
                });
            }

            const dismissRateBtn = container.querySelector('#sc-dismissRateBtn');
            if (dismissRateBtn) {
                dismissRateBtn.addEventListener('click', () => {
                    saveRatingState({ dismissed: true });
                    updateRatingBanner();
                });
            }

            // Sourcing Sheet View Rendering
            function renderSourcingList() {
                const list = getSourcingList();
                const itemsContainer = container.querySelector('#sc-itemsContainer');
                const statProfit = container.querySelector('#sc-statProfit');
                const statRoi = container.querySelector('#sc-statRoi');
                const statItems = container.querySelector('#sc-statItems');
                const sourcingTitleCount = container.querySelector('#sc-sourcingTitleCount');
                const headerListCount = container.querySelector('#sc-headerListCount');
                const sourcingBadge = container.querySelector('#sc-sourcingBadge');

                const countStr = `${list.length}/${MAX_SOURCING_ITEMS}`;
                if (headerListCount) headerListCount.textContent = list.length;
                if (sourcingBadge) sourcingBadge.textContent = countStr;
                if (sourcingTitleCount) sourcingTitleCount.textContent = list.length;
                if (statItems) statItems.textContent = countStr;

                itemsContainer.innerHTML = '';
                if (list.length === 0) {
                    itemsContainer.innerHTML = '<div style="text-align: center; color: #94a3b8; padding: 20px; font-size: 11px;">Your Sourcing List is empty. Save items from the calculator to track margins!</div>';
                    statProfit.textContent = '$0.00';
                    statRoi.textContent = '0%';
                    return;
                }

                let totalP = 0;
                let totalR = 0;

                list.forEach((item, idx) => {
                    totalP += (item.bestProfit || 0);
                    totalR += (item.bestRoi || 0);

                    const card = document.createElement('div');
                    card.className = 'seller-calc-item-card';
                    const isNeg = (item.bestProfit || 0) < 0;
                    const pStr = isNeg ? `-$${Math.abs(item.bestProfit).toFixed(2)}` : `+$${(item.bestProfit || 0).toFixed(2)}`;
                    const urlHtml = item.url ? `<a href="${item.url}" target="_blank" class="seller-calc-item-link">🔗 Link</a>` : '';

                    card.innerHTML = `
                        <div class="seller-calc-item-card-header">
                            <div style="display: flex; align-items: center; overflow: hidden;">
                                <span class="seller-calc-item-card-title" title="${item.title}">${item.title}</span>
                                ${urlHtml}
                            </div>
                            <button class="seller-calc-item-del-btn" data-index="${idx}">×</button>
                        </div>
                        <div class="seller-calc-item-card-details">
                            <span>Cost: $${item.cost.toFixed(2)} → Sell: $${item.sellPrice.toFixed(2)}</span>
                            <span style="color: ${isNeg ? '#ef4444' : '#4ade80'}; font-weight: 700;">${pStr} (${item.bestRoi.toFixed(0)}%)</span>
                        </div>
                    `;

                    card.querySelector('.seller-calc-item-del-btn').addEventListener('click', () => {
                        list.splice(idx, 1);
                        saveSourcingList(list);
                        renderSourcingList();
                    });
                    itemsContainer.appendChild(card);
                });

                statProfit.textContent = totalP >= 0 ? `$${totalP.toFixed(2)}` : `-$${Math.abs(totalP).toFixed(2)}`;
                statRoi.textContent = `${(totalR / list.length).toFixed(0)}%`;
            }

            // Stores Settings Rendering
            function renderStoresSettings() {
                const storesList = container.querySelector('#sc-storesList');
                const enabled = getEnabledStores();
                storesList.innerHTML = '';

                PLATFORMS_META.forEach(p => {
                    const row = document.createElement('div');
                    row.className = 'seller-calc-store-item';
                    const checked = enabled[p.id] !== false;

                    row.innerHTML = `
                        <div>
                            <span class="seller-calc-store-name">${p.baseName}</span>
                            <span class="seller-calc-store-desc">${p.desc}</span>
                        </div>
                        <label class="seller-calc-switch">
                            <input type="checkbox" data-id="${p.id}" ${checked ? 'checked' : ''}>
                            <span class="seller-calc-slider"></span>
                        </label>
                    `;

                    row.querySelector('input').addEventListener('change', (e) => {
                        enabled[p.id] = e.target.checked;
                        saveEnabledStores(enabled);
                        calculate();
                    });
                    storesList.appendChild(row);
                });
            }

            // Save to Sourcing List
            container.querySelector('#sc-saveToSourcingBtn').addEventListener('click', () => {
                const list = getSourcingList();
                if (list.length >= MAX_SOURCING_ITEMS) {
                    showToast('⚠️ Sourcing List full (50 max). Export CSV or remove items.', 'seller-calc-status-warn');
                    return;
                }

                const cost = parseFloat(costInp.value) || 0;
                const price = parseFloat(sellPriceInp.value) || 0;
                const ship = parseFloat(shippingInp.value) || 0;
                const cat = categorySelect.options[categorySelect.selectedIndex] ? categorySelect.options[categorySelect.selectedIndex].text : 'General Merchandise';

                const rates = CATEGORY_RATES[categorySelect.value] || CATEGORY_RATES.general;
                const enabled = getEnabledStores();
                const activePlatforms = PLATFORMS_META.filter(p => enabled[p.id] !== false);

                let bestProfit = -Infinity;
                let bestChannel = currentData.platform || 'Direct';
                let bestRoi = 0;

                activePlatforms.forEach(p => {
                    const pRates = rates[p.id] || { rate: 0.15, fixed: 0.30 };
                    const fee = (price * pRates.rate) + pRates.fixed;
                    const profit = price - (cost + ship + fee);
                    if (profit > bestProfit) {
                        bestProfit = profit;
                        bestChannel = p.baseName;
                        bestRoi = cost > 0 ? (profit / cost) * 100 : 0;
                    }
                });

                if (bestProfit === -Infinity) {
                    bestProfit = 0;
                    bestRoi = 0;
                }

                const newItem = {
                    id: Date.now().toString(),
                    date: new Date().toLocaleDateString(),
                    title: currentData.title || document.title || 'Product Listing',
                    category: cat,
                    url: currentData.url || window.location.href,
                    cost,
                    sellPrice: price,
                    shipping: ship,
                    bestChannel,
                    bestProfit,
                    bestRoi
                };

                list.unshift(newItem);
                saveSourcingList(list);
                renderSourcingList();
                const count = list.length;
                const headerCount = container.querySelector('#sc-headerListCount');
                const badge = container.querySelector('#sc-sourcingBadge');
                if (headerCount) headerCount.textContent = count;
                if (badge) badge.textContent = `${count}/50`;
                showToast(`💾 Saved "${(newItem.title || 'Item').substring(0, 22)}..." to Sourcing List!`);
            });

            // Robust Multi-Engine CSV Export
            function downloadCsvData(csvText, filename) {
                // Try Chrome Extension Background Download API first (bypasses CSP on Poshmark, Amazon, eBay)
                if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
                    try {
                        chrome.runtime.sendMessage({
                            action: "DOWNLOAD_CSV",
                            filename: filename,
                            csv: csvText
                        }, (response) => {
                            if (chrome.runtime.lastError || !response || !response.success) {
                                triggerClientDownload(csvText, filename);
                            }
                        });
                        return;
                    } catch (e) {
                        // Fallback to client download
                    }
                }
                triggerClientDownload(csvText, filename);
            }

            function triggerClientDownload(csvText, filename) {
                try {
                    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.style.display = 'none';
                    link.setAttribute('href', url);
                    link.setAttribute('download', filename);
                    (document.body || document.documentElement).appendChild(link);
                    link.click();
                    setTimeout(() => {
                        try {
                            link.remove();
                            URL.revokeObjectURL(url);
                        } catch (e) { }
                    }, 1500);
                } catch (err) {
                    // Fallback to Data URI if Blob is restricted
                    try {
                        const dataUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvText);
                        const link = document.createElement('a');
                        link.style.display = 'none';
                        link.setAttribute('href', dataUri);
                        link.setAttribute('download', filename);
                        (document.body || document.documentElement).appendChild(link);
                        link.click();
                        setTimeout(() => {
                            try { link.remove(); } catch (e) { }
                        }, 1500);
                    } catch (e2) {
                        console.error('CSV Export Error:', e2);
                    }
                }
            }

            // CSV Export Button
            container.querySelector('#sc-exportCsvBtn').addEventListener('click', () => {
                const list = getSourcingList();
                if (list.length === 0) {
                    showToast('⚠️ Sourcing List is empty. Save items from the calculator to export!', 'seller-calc-status-warn');
                    return;
                }

                const headers = ["Date", "Item Title", "Category", "Product URL", "Item Cost ($)", "Sell Price ($)", "Shipping ($)", "Best Channel", "Net Profit ($)", "ROI (%)"];
                const escapeCsv = (val) => `"${String(val !== undefined && val !== null ? val : '').replace(/"/g, '""')}"`;

                const rows = list.map(item => [
                    escapeCsv(item.date || new Date().toLocaleDateString()),
                    escapeCsv(item.title || 'Untitled Item'),
                    escapeCsv(item.category || 'General Merchandise'),
                    escapeCsv(item.url || 'N/A'),
                    (typeof item.cost === 'number' ? item.cost : parseFloat(item.cost) || 0).toFixed(2),
                    (typeof item.sellPrice === 'number' ? item.sellPrice : parseFloat(item.sellPrice) || 0).toFixed(2),
                    (typeof item.shipping === 'number' ? item.shipping : parseFloat(item.shipping) || 0).toFixed(2),
                    escapeCsv(item.bestChannel || 'N/A'),
                    (typeof item.bestProfit === 'number' ? item.bestProfit : parseFloat(item.bestProfit) || 0).toFixed(2),
                    `${(typeof item.bestRoi === 'number' ? item.bestRoi : parseFloat(item.bestRoi) || 0).toFixed(0)}%`
                ].join(','));

                const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
                const filename = `sourcing_scout_list_${new Date().toISOString().split('T')[0]}.csv`;
                downloadCsvData(csvContent, filename);
                saveRatingState({ exportedCsv: true });
                updateRatingBanner();
                showToast(`📥 Exported CSV sheet with ${list.length} scouted items!`);
            });

            // Clear List
            container.querySelector('#sc-clearListBtn').addEventListener('click', () => {
                if (confirm('Clear all scouted items in Sourcing List?')) {
                    saveSourcingList([]);
                    renderSourcingList();
                    showToast('🗑️ Sourcing List cleared.');
                }
            });

            // Minimize to floating badge
            const minBtn = container.querySelector('#sc-minimizeBtn');
            if (minBtn) {
                minBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    renderMinimizedBadge();
                });
            }

            calculate();
            updateRatingBanner();
        }

        function renderMinimizedBadge() {
            isWindowExpanded = false;
            if (!currentData.price || currentData.price <= 0) {
                const fresh = scrapeCurrentListing();
                if (fresh && fresh.price > 0) {
                    currentData = { ...currentData, ...fresh };
                    if (!sellPriceVal || sellPriceVal <= 0) sellPriceVal = fresh.price;
                }
            }
            const activePrice = sellPriceVal > 0 ? sellPriceVal : (currentData.price > 0 ? currentData.price : 0);
            const displayPrice = activePrice > 0 ? `$${activePrice.toFixed(2)}` : '';
            const badgeText = displayPrice ? `Seller Calculator (${displayPrice})` : `Seller Calculator`;
            container.innerHTML = `
                <div class="seller-calc-floating-badge" id="sc-floatingBadgeBtn" title="Open Seller Fees & Profits Calculator">
                    ${APP_ICON_URL ? `<img src="${APP_ICON_URL}" class="seller-calc-badge-icon" alt="" />` : ''}
                    <span>${badgeText}</span>
                </div>
            `;
            const btn = container.querySelector('#sc-floatingBadgeBtn');
            if (btn) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    renderFullWidget();
                });
            }
        }

        renderMinimizedBadge();

        return {
            expand: () => renderFullWidget(),
            minimize: () => renderMinimizedBadge(),
            isExpanded: () => isWindowExpanded,
            getContainer: () => container,
            updateData: (newData) => {
                if (!newData) newData = scrapeCurrentListing();
                if (!newData) return;
                if (newData.price > 0) {
                    currentData.price = newData.price;
                    if (!sellPriceVal || sellPriceVal <= 0) {
                        sellPriceVal = newData.price;
                    }
                }
                if (newData.shipping > 0) {
                    currentData.shipping = newData.shipping;
                    if (!shippingVal || shippingVal <= 0) {
                        shippingVal = newData.shipping;
                    }
                }
                if (newData.title) currentData.title = newData.title;
                if (newData.platform) currentData.platform = newData.platform;
                if (newData.url) currentData.url = newData.url;
                if (newData.category) selectedCategory = newData.category;
                if (newData.amazonCategory) currentData.amazonCategory = newData.amazonCategory;
                if (newData.amazonSpecs) currentData.amazonSpecs = newData.amazonSpecs;
                if (newData.ebayCategory) currentData.ebayCategory = newData.ebayCategory;
                if (newData.walmartCategory) currentData.walmartCategory = newData.walmartCategory;
                if (newData.walmartSpecs) currentData.walmartSpecs = newData.walmartSpecs;

                if (!isWindowExpanded) {
                    const badgeSpan = container.querySelector('#sc-floatingBadgeBtn span');
                    if (badgeSpan) {
                        const activePrice = sellPriceVal > 0 ? sellPriceVal : (currentData.price > 0 ? currentData.price : 0);
                        const displayPrice = activePrice > 0 ? `$${activePrice.toFixed(2)}` : '';
                        badgeSpan.textContent = displayPrice ? `Seller Calculator (${displayPrice})` : `Seller Calculator`;
                    }
                } else {
                    const amazonRevBtn = container.querySelector('#sc-amazonRevBtn');
                    if (amazonRevBtn) {
                        amazonRevBtn.style.display = isAmazonComSite() ? 'flex' : 'none';
                    }
                    const ebayRevBtn = container.querySelector('#sc-ebayRevBtn');
                    if (ebayRevBtn) {
                        ebayRevBtn.style.display = isEbayComSite() ? 'flex' : 'none';
                    }
                    const poshRevBtn = container.querySelector('#sc-poshRevBtn');
                    if (poshRevBtn) {
                        poshRevBtn.style.display = isPoshmarkSite() ? 'flex' : 'none';
                    }
                    const walmartRevBtn = container.querySelector('#sc-walmartRevBtn');
                    if (walmartRevBtn) {
                        walmartRevBtn.style.display = isWalmartSite() ? 'flex' : 'none';
                    }
                    const etsyRevBtn = container.querySelector('#sc-etsyRevBtn');
                    if (etsyRevBtn) {
                        etsyRevBtn.style.display = isEtsySite() ? 'flex' : 'none';
                    }
                    const banner = container.querySelector('#sc-rateBanner');
                    const vMain = container.querySelector('#seller-calc-view-main');
                    const vSourcing = container.querySelector('#seller-calc-view-sourcing');
                    const onEligibleView = (vMain && vMain.style.display !== 'none') || (vSourcing && vSourcing.style.display !== 'none');
                    if (banner) {
                        banner.style.display = (onEligibleView && shouldShowRatingBanner()) ? 'flex' : 'none';
                    }
                }
            }
        };
    }

    function toggleWidget() {
        if (!activeWidgetInstance) {
            activeWidgetInstance = createOrUpdateWidget();
        }
        if (activeWidgetInstance) {
            const parent = document.body || document.documentElement;
            const container = activeWidgetInstance.getContainer();
            if (parent && container && !document.getElementById('seller-calc-overlay-container')) {
                parent.appendChild(container);
            }

            if (activeWidgetInstance.isExpanded()) {
                activeWidgetInstance.minimize();
            } else {
                activeWidgetInstance.expand();
            }
        }
    }

    window.__SELLER_CALC_TOGGLE__ = toggleWidget;

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        try {
            chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
                if (request && request.action === "TOGGLE_SELLER_CALCULATOR") {
                    toggleWidget();
                    sendResponse({ status: "ok" });
                }
            });
        } catch (e) { }
    }

    function init() {
        const parent = document.body || document.documentElement;
        if (!parent) {
            window.addEventListener('DOMContentLoaded', init, { once: true });
            return;
        }

        let retries = 0;
        function checkAndMount() {
            const data = scrapeCurrentListing();
            if (!activeWidgetInstance) {
                activeWidgetInstance = createOrUpdateWidget(data);
            } else {
                const currentParent = document.body || document.documentElement;
                const container = activeWidgetInstance.getContainer();
                if (currentParent && container && !document.getElementById('seller-calc-overlay-container')) {
                    currentParent.appendChild(container);
                }
                if (data && data.price > 0 && !activeWidgetInstance.isExpanded()) {
                    activeWidgetInstance.updateData(data);
                }
            }

            if (retries < 12) {
                retries++;
                setTimeout(checkAndMount, 500);
            }
        }

        checkAndMount();

        let lastHref = location.href;
        setInterval(() => {
            if (location.href !== lastHref) {
                lastHref = location.href;
                const freshData = scrapeCurrentListing();
                if (activeWidgetInstance) {
                    activeWidgetInstance.updateData(freshData);
                }
            }
        }, 800);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

