// ==UserScript==
// @name            GTAO Single Page Career Progress
// @author          PLTytus
// @version         1.0.4
// @namespace       http://gtaweb.eu/tampermonkey
// @downloadURL     https://gitlab.com/PLTytus/tampermonkey-gtao-single-page-career-progress/-/raw/master/gtao-single-page-career-progress.user.js
// @updateURL       https://gitlab.com/PLTytus/tampermonkey-gtao-single-page-career-progress/-/raw/master/gtao-single-page-career-progress.meta.js
// @match           https://www.rockstargames.com/gta-online/career-progress
// @match           https://www.rockstargames.com/*/gta-online/career-progress
// ==/UserScript==

(function() {
    'use strict';

    var BEARER = null;
    var TIERS_TRANS = [];
    const TIERS = 4;

    function number_format(number, decimals, dec_point, thousands_sep){
        number = (number + '').replace(/[^0-9+\-Ee.]/g, '');
        let n = !isFinite(+number) ? 0 : +number,
            prec = !isFinite(+decimals) ? 0 : Math.abs(decimals),
            sep = (typeof thousands_sep === 'undefined') ? ',' : thousands_sep,
            dec = (typeof dec_point === 'undefined') ? '.' : dec_point,
            s = '',
            toFixedFix = function(n, prec){
                let k = Math.pow(10, prec);
                return '' + Math.round(n * k) / k;
            };
        s = (prec ? toFixedFix(n, prec) : '' + Math.round(n)).split('.');
        if(s[0].length > 3){
            s[0] = s[0].replace(/\B(?=(?:\d{3})+(?!\d))/g, sep);
        }
        if((s[1] || '').length < prec){
            s[1] = s[1] || '';
            s[1] += new Array(prec - s[1].length + 1).join('0');
        }
        return s.join(dec);
    }

    function getCookie(cname){
        var name = cname + "=";
        var decodedCookie = decodeURIComponent(document.cookie);
        var ca = decodedCookie.split(';');
        for(var i = 0; i <ca.length; i++){
            var c = ca[i];
            while(c.charAt(0) == ' '){
                c = c.substring(1);
            }
            if(c.indexOf(name) == 0){
                return c.substring(name.length, c.length);
            }
        }
        return null;
    }

    function getLocale(){
        return getCookie("rockstarweb_lang.prod") ? getCookie("rockstarweb_lang.prod").replace(/-/g, '_').toLocaleLowerCase() : (
            location.pathname.split("/")[2].length == 2 ? location.pathname.split("/")[2] : "en_us"
        );
    }

    function getLocale2(){
        return getCookie("rockstarweb_lang.prod") ? getCookie("rockstarweb_lang.prod") : (
            location.pathname.split("/")[2].length == 2 ? location.pathname.split("/")[2] : "en-US"
        );
    }

    function getBearer(callback=null, callbackArgs=[], errorCallback=null, errorCallbackArgs=[]){
        fetch("https://www.rockstargames.com/auth/ping-bearer.json", {
            "method": "POST",
        }).then(response => {
            if(!response.ok) throw new Error("NETWORK ERROR");
            return response.json();
        }).then(response => {
            if(response.bearerToken){
                BEARER = response.bearerToken;
                if(callback) callback(...callbackArgs);
            } else {
                fetch("https://signin.rockstargames.com/connect/cors/check/rsg", {
                    "headers": {
                        "content-type": "application/x-www-form-urlencoded; charset=utf-8",
                        "x-requested-with": "XMLHttpRequest"
                    },
                    "body": "fingerprint={\"fp\":{\"device_name\":\"unknown\"}}",
                    "method": "POST",
                    "mode": "cors",
                    "credentials": "include"
                }).then(response => {
                    if(!response.ok) throw new Error("NETWORK ERROR");
                    return response.text();
                }).then(code => {
                    if(!code.match(/^"[0-9a-f\-]+"$/)) throw new Error("UNKNOWN ERROR");
            
                    code = code.substring(1, code.length - 1);
            
                    fetch(`https://www.rockstargames.com/auth/gateway.json?code=${code}`, {
                        "method": "GET",
                    }).then(response => {
                        if(!response.ok) throw new Error("NETWORK ERROR");
                        return response.json();
                    }).then(response => {
                        if(response.bearerToken){
                            BEARER = response.bearerToken;
                            if(callback) callback(...callbackArgs);
                        } else {
                            throw new Error("GATEWAY ERROR");
                        }
                    }).catch(error => {
                        console.debug("Something went wrong AUTH/GATEWAY:", error);
                        if(errorCallback){
                            errorCallback(...errorCallbackArgs);
                        } else {
                            alert("Something went wrong, please try again later!");
                        }
                    });
                }).catch(error => {
                    console.debug("Something went wrong CORS/CHECK/RSG:", error);
                    if(errorCallback){
                        errorCallback(...errorCallbackArgs);
                    } else {
                        alert("Something went wrong, please try again later!");
                    }
                });
            }
        }).catch(error => {
            console.debug("Something went wrong AUTH/PING-BEARER:", error);
            if(errorCallback){
                errorCallback(...errorCallbackArgs);
            } else {
                alert("Something went wrong, please try again later!");
            }
        });
    };

    function getSummary(platform, slot, getSections="__ALL__"){
        document.querySelector("[data-testid='PackPage:logged-in-with-characters']").parentNode.parentNode.childNodes[1]?.remove(); // tag filtering

        if(getSections == "__ALL__"){
            let sectionsContatiner = document.querySelector("[data-testid='pack-list']");
            sectionsContatiner.innerHTML = '';
            sectionsContatiner.setAttribute('style', 'display: flex; z-index: 1; flex-direction: column; gap: 16px;');
        } else if(getSections){
            let cont = document.querySelector(`#_monkey_section_${getSections}_${platform}_${slot}`);
            cont.classList.add('_monkey_section_loading');
            cont.querySelectorAll('._monkey_section_tiers, ._monkey_section_challenges, ._monkey_section_rewards, ._monkey_section_loading').forEach(c => c.remove());
            cont.innerHTML += `<div class='_monkey_section_loading'>Loading data...</div>`;
        }

        if(!["pcalt", "ps5", "xboxsx"].includes(platform)){
            document.querySelector("[data-testid='PackPage:headerDescription']").innerHTML = "Career Progress is not available on this platform!";
            return false;
        }

        fetch(`https://scapi.rockstargames.com/games/gtao/career/progress/summary?platform=${platform}&slot=${slot}`, {
            method: "GET",
            credentials: 'same-origin',
            mode: 'cors',
            headers: {
                "Authorization": `Bearer ${BEARER}`,
                'X-Requested-With': 'XMLHttpRequest',
                'X-Lang': getLocale2(),
            },
        }).then(response => {
            if(!response.ok) throw new Error("NETWORK ERROR");
            return response.json();
        }).then(response => {
            let totalSections = response.result.sections.length;
            let tiersDone = [...Array(TIERS)].map((_, tier) => response.result.sections.reduce((a, x) => a+(+x.tiers[tier].isComplete), 0));
            let tiersDoneWithLowerTiersDone = [...Array(TIERS)].map((_, tier) => tier == 0 ? tiersDone[tier] : response.result.sections.reduce((a, x) => a+(x.tiers.slice(0, tier + 1).reduce((a, x) => !x.isComplete ? 0 : a, 1)), 0));
            let totalPercentage = Math.round(tiersDone.reduce((a, x) => a + x, 0) / (totalSections * TIERS) * 100);

            let percentBar = document.querySelector("[data-testid='PackPage:logged-in-with-characters'] h1");
            percentBar.innerText = totalPercentage + '%';
            percentBar.parentNode.setAttribute('style', `--percentage: ${totalPercentage}; --fill: #ffffff;`);
            percentBar.nextSibling.nextSibling?.remove(); // desc: Your career progress is x% completed.

            document.querySelectorAll("[data-testid='ProgressBar:barContainer']").forEach((pb, i) => {
                let tier = i % TIERS;
                TIERS_TRANS[tier] = pb.parentNode.previousSibling.textContent;
                pb.querySelector("div").setAttribute('style', `width: ${tiersDone[tier]/totalSections*100}%;`);
                pb.nextSibling.style.minWidth = JSON.stringify(tiersDone)==JSON.stringify(tiersDoneWithLowerTiersDone) ? '3.2rem' : '5rem';
                pb.nextSibling.querySelector(`span:first-child`).innerHTML = tier == 0 || tiersDone[tier] == tiersDoneWithLowerTiersDone[tier] ? tiersDone[tier] : `<font style='white-space:nowrap;'>${tiersDone[tier]} (${tiersDoneWithLowerTiersDone[tier]})</font>`;
                pb.nextSibling.querySelector(`span:last-child`).innerText = totalSections;
            });

            if(getSections == "__ALL__"){
                let sectionsContatiner = document.querySelector("[data-testid='pack-list']");

                Object.entries(response.result.sections.reverse()).forEach(([i, section]) => {
                    sectionsContatiner.innerHTML += `<div id='_monkey_section_${section.id}_${platform}_${slot}' class='_monkey_section _monkey_section_loading'>`
                        + `<div class='_monkey_section_label'>`
                            + (LINKS[section.sectionName] ? `<a href="${LINKS[section.sectionName]}" target="_blank">${section.sectionName}</a>` : `<span>${section.sectionName}</span>`)
                            + `<span class='_monkey_section_reload' style='display:none;' data-platform='${platform}' data-slot='${slot}' data-section='${section.id}'>&#10227;</span>`
                        + `</div>`
                        + `<div class='_monkey_section_loading'>Loading data...</div>`
                    + `</div>`;

                    setTimeout(() => getSection(section.id, platform, slot), 1000 * i);
                });
            } else if(getSections){
                getSection(getSections, platform, slot);
            }
        }).catch(error => {
            console.debug("Something went wrong, most likely BEARER:", error);
            getBearer(getSummary, [platform, slot, getSections], getSections && getSections != "__ALL__" ? () => {
                document.querySelector(`#_monkey_section_${id}_${platform}_${slot} ._monkey_section_loading`).innerHTML = `<span style='color:red;'>Something went wrong, please try again later!</span>`;
            } : null);
        });
    }

    function getSection(id, platform, slot){
        let cont = document.querySelector(`#_monkey_section_${id}_${platform}_${slot}`);
        cont.classList.add('_monkey_section_loading');
        cont.querySelectorAll('._monkey_section_tiers, ._monkey_section_challenges, ._monkey_section_rewards, ._monkey_section_loading').forEach(c => c.remove());
        cont.innerHTML += `<div class='_monkey_section_loading'>Loading data...</div>`;

        fetch(`https://scapi.rockstargames.com/games/gtao/career/progress/section?section=${id}&platform=${platform}&slot=${slot}`, {
            method: "GET",
            credentials: 'same-origin',
            mode: 'cors',
            headers: {
                "Authorization": `Bearer ${BEARER}`,
                'X-Requested-With': 'XMLHttpRequest',
                'X-Lang': getLocale2(),
            },
        }).then(response => {
            if(!response.ok) throw new Error("NETWORK ERROR");
            return response.json();
        }).then(response => {
            let sectionDone = true;
            let previousTierDone = true;

            Object.entries(response.result.tiers).forEach(([i, data]) => {
                let last = i == TIERS - 1 ? '_monkey_section_last' : '';
                let tierDone = true;

                cont.innerHTML += `<div class='_monkey_section_tiers _monkey_section_tiers_${i} ${last}'>${TIERS_TRANS[i]}</div>`;

                cont.innerHTML += `<div class='_monkey_section_challenges ${last}'>`
                    + data.challenges.map(ch => {
                        let done = ch.playerProgress >= ch.totalProgress;
                        let css = done ? '_monkey_section_collected' : '';
                        if(!done){
                            previousTierDone = false;
                            tierDone = false;
                            sectionDone = false;
                        }

                        return `<span class='_monkey_section_cb ${css}'>${done ? '&#x2611;' : '&#x2610;'}</span>`
                            + `<span class='${css} _monkey_section_challenge'>[${number_format(ch.playerProgress >= ch.totalProgress ? ch.totalProgress : ch.playerProgress, 0, ',', '.')}/${number_format(ch.totalProgress, 0, ',', '.')}] ${ch.hint}</span>`
                            + (ch.tasks ? ch.tasks.map(t => {
                                let css = t.isComplete ? '_monkey_section_collected' : '';

                                return `<span class='${css}'></span>`
                                    + `<span class='_monkey_section_cb ${css}'>${t.isComplete ? '&#x2611;' : '&#x2610;'}</span>`
                                    + `<span class='${css}'>${t.hint}</span>`;
                            }).join('') : '');
                    }).join('')
                    + `<span></span>`; // fake
                + `</div>`

                cont.innerHTML += `<div class='_monkey_section_rewards ${last}'>`
                    + data.rewards.map(r => {
                        let css = r.isCollected ? '_monkey_section_collected' : (tierDone && previousTierDone ? '_monkey_section_tocollect' : '');
                        return `<span class='_monkey_section_cb ${css}'>${r.isCollected ? '&#x2611;' : '&#x2610;'}</span><span class='${css}'>${r.label}</span>`;
                    }).join('')
                    + `<span></span>`; // fake
                + `</div>`;

                cont.querySelector(`._monkey_section_tiers_${i}`).classList.toggle('_monkey_section_collected', tierDone);
                cont.querySelector(`._monkey_section_label`).classList.toggle('_monkey_section_collected', sectionDone);
            });

            cont.querySelector('._monkey_section_loading')?.remove();
        }).catch(error => {
            console.debug("Something went wrong:", error);
            cont.querySelector('._monkey_section_loading').innerHTML = `<span style='color:red;'>Something went wrong, please try again later!</span>`;
        }).finally(() => {
            cont.querySelector(`._monkey_section_reload`).style.display = 'unset';
        });
    }

    let style = document.createElement('style');
    document.head.appendChild(style);
    style.appendChild(document.createTextNode(`
        ._monkey_section {
            display: grid;
            grid-template-columns: min-content 2fr 1fr;
            border: 1px solid #262626;
            background: #141414;
            border-radius: 16px;
        }
        ._monkey_section > * {
            border: 1px solid #262626;
            padding: 4px 8px;
            font-size: 16px;
        }
        ._monkey_section_loading ._monkey_section_loading {
            grid-column: 1 / span 3;
            padding: 25px;
            font-size: 0.925em;
            border-radius: 0 0 16px 16px;
        }
        ._monkey_section_label {
            grid-row: 1;
            grid-column: 1 / span 3;
            text-align: center;
            font-weight: bold;
            padding: 8px 16px;
            font-size: 1.1em;
            border-radius: 16px 16px 0 0;
            position: relative;
        }
        ._monkey_section_reload {
            position: absolute;
            right: 16px;
            font-weight: normal;
            color: #c5c0c0;
            cursor: pointer;
            top: 50%;
            translate: 0 -50%;
        }
        ._monkey_section_tiers {
            white-space: nowrap;
            font-weight: bold;
            font-size: 18px;
        }
        ._monkey_section_challenges {
            display: grid;
            grid-auto-rows: min-content;
            grid-template-columns: min-content min-content 1fr;
            gap: 0 5px;
        }
        ._monkey_section_challenge {
            grid-column: 2 / span 2;
        }
        ._monkey_section_rewards {
            display: grid;
            grid-template-columns: min-content 1fr;
            grid-auto-rows: min-content;
            gap: 0 5px;
            color: gray;
        }
        ._monkey_section_collected {
            color: gray;
        }
        ._monkey_section_tocollect {
            color: white;
        }
        ._monkey_section_collected:not(._monkey_section_cb, ._monkey_section_tiers, ._monkey_section_label) {
            text-decoration: line-through;
        }
        ._monkey_section_tiers._monkey_section_last {
            border-bottom-left-radius: 16px;
        }
        ._monkey_section_rewards._monkey_section_last {
            border-bottom-right-radius: 16px;
        }
    `));

    var PLATFORM = null;
    var SLOT = null;
    var LINKS = {};

    function getSectionsLinks(){
        fetch(`https://graph.rockstargames.com/?origin=https://www.rockstargames.com&operationName=SecondaryNavContent&variables=%7B%22locale%22%3A%22${getLocale()}%22%7D&extensions=%7B%22persistedQuery%22%3A%7B%22version%22%3A1%2C%22sha256Hash%22%3A%220956b41f31bbf7a442bbd094ca01a9e545be956a03098e0c8107c8253a1dcb61%22%7D%7D`, {
            "method": "GET",
        }).then(response => {
            if(!response.ok) throw new Error("NETWORK ERROR");
            return response.json();
        }).then(response => {
            try {
                // don't use `response.data.all[0].tina.payloadRepresentedAsTree.tree[0].children`, it does not include all sections, eg. the cayo perico heist
                response.data.tinaModulesInfo.forEach(x => {
                    Object.values(x.tina.payloadRepresentedAsTree.tree[0].children).forEach(d => {
                        LINKS[d.title.toLocaleUpperCase()] = location.pathname.replace('/career-progress', d.link.replace(/^\./, ''));
                    });
                });

                document.querySelectorAll(`._monkey_section_label > span:not(._monkey_section_reload)`).forEach(x => {
                    if(LINKS[x.innerHTML]) x.innerHTML = `<a href="${LINKS[x.innerHTML]}" target="_blank">${x.innerHTML}</a>`;
                });
            } catch(_){
                throw new Error("LINKS SCHEMA ERROR");
            }
        }).catch(error => {
            console.debug("Something went wrong LINKS:", error);
            setTimeout(getSectionsLinks, 10 * 1000);
        });
    }

    async function initCustomCareerProgress(){
        let avatar = document.querySelector("img[data-testid='ProfileCard:avatar']");
        let packList = document.querySelector("[data-testid='pack-list']");

        while(!packList){
            packList = document.querySelector("[data-testid='pack-list']");
            await new Promise((resolve) => setTimeout(resolve));
        }

        alert("Please, click on yours avatar!");

        while(!avatar || !packList){
            avatar = document.querySelector("img[data-testid='ProfileCard:avatar']");
            await new Promise((resolve) => setTimeout(resolve));
        }

        packList.addEventListener("click", function(e){
            if(e.target.classList.contains('_monkey_section_reload')){
                e.target.style.di
