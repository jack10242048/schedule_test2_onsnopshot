// firebase 設定
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { 
  getFirestore, collection, addDoc, getDocs,
  deleteDoc, doc, query, where, setDoc,orderBy,
  updateDoc, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyD_esx9t9jbVXC9v134vf1hxir7Bfg5gr8",
    authDomain: "schedule-test2.firebaseapp.com",
    projectId: "schedule-test2",
    storageBucket: "schedule-test2.firebasestorage.app",
    messagingSenderId: "838578070736",
    appId: "1:838578070736:web:57574d77caea220ca62ad5"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);


// 當前時間
function updateTime(){

    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth()+1).padStart(2,"0");
    const day = String(now.getDate()).padStart(2,"0");

    const hours = String(now.getHours()).padStart(2,"0");
    const minutes = String(now.getMinutes()).padStart(2,"0");
    const seconds = String(now.getSeconds()).padStart(2,"0");

    const text = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

    document.getElementById("timeDisplay").textContent = text;

}

setInterval(updateTime,1000);
updateTime();

// 截圖功能
window.capture = function () { 

    html2canvas(document.querySelector(".picture_area")).then(canvas => {

        const img = canvas.toDataURL("image/png");

        // 取得現在日期與時間
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        const hours = String(now.getHours()).padStart(2, "0");
        const minutes = String(now.getMinutes()).padStart(2, "0");
        const seconds = String(now.getSeconds()).padStart(2, "0");

        // 檔名：日期 + 時間
        const filename = `${year}-${month}-${day}_${hours}-${minutes}-${seconds}.png`;

        const link = document.createElement("a");
        link.href = img;
        link.download = filename;
        link.click();

    });

}

// ======================
// Loading 控制
// ======================

let isLoading = false;

function showLoading(){
    document.getElementById("loadingOverlay").style.display = "flex";
}

function hideLoading(){
    document.getElementById("loadingOverlay").style.display = "none";
}

async function runWithLoading(task){

    if(isLoading) return;

    try{

        isLoading = true;
        showLoading();

        return await task();

    }finally{

        hideLoading();
        isLoading = false;

    }

}


// ======================
// dropzone 功能
// ======================

function addDropzoneEvents(zone){

    zone.addEventListener("dragover", (e)=>{
        e.preventDefault();
    });

    zone.addEventListener("drop", async (e)=>{

        if(isLoading) return;

        e.preventDefault();

        const id = e.dataTransfer.getData("id");
        const element = document.getElementById(id);

        if(!element) return;



        if(zone.classList.contains("people_delete_container")){

            if(confirm("確定刪除此人員？")){

                const personId = id;

                await runWithLoading(async ()=>{

                    await deleteDoc(doc(db, "people", personId));

                    const q = query(
                        collection(db,"assignments"),
                        where("personId","==",personId)
                    );

                    const snapshot = await getDocs(q);

                    for(const assignmentDoc of snapshot.docs){
                        await deleteDoc(doc(db,"assignments",assignmentDoc.id));
                    }

                });

                // 像刪事件一樣重新抓 DOM
                const personElement = document.getElementById(personId);
                if(personElement){
                    personElement.remove();
                }

            }

        }


        else{

            zone.appendChild(element);

            const personId = element.id;

            let eventId;

            if(zone.classList.contains("schedule_item_people")){
                eventId = zone.closest(".schedule_item").dataset.id;
            }
            else if(zone.classList.contains("people_container")){
                eventId = "waiting";
            }
            else if(zone.classList.contains("rest_people_container")){
                eventId = "rest";
            }

            await runWithLoading(async ()=>{

                await updateDoc(doc(db,"people",personId),{
                    eventId: eventId
                });

            });

        }

    });

}


// ======================
// 拖曳功能
// ======================

function enableDrag(person){

    person.addEventListener("dragstart", (e)=>{
        e.dataTransfer.setData("id", person.id);
    });

}


// ======================
// 事件刪除
// ======================

function enableEventDelete(button){

    button.addEventListener("click", async function(){

        if(isLoading) return;

        const item = button.closest(".schedule_item");
        const peopleContainer = document.querySelector(".people_container");

        const eventId = item.dataset.id;

        if(confirm("確定刪除此事件？")){

            try{

                await runWithLoading(async ()=>{

                    await deleteDoc(doc(db, "events", eventId));

                    const q = query(
                        collection(db,"people"),
                        where("eventId","==",eventId)
                    );

                    const snapshot = await getDocs(q);

                    for (const personDoc of snapshot.docs) {

                        await updateDoc(doc(db,"people",personDoc.id),{
                            eventId:"waiting"
                        });

                    }

                });

                const peopleDiv = item.querySelector(".schedule_item_people");

                if(peopleDiv){

                    const persons = peopleDiv.querySelectorAll(".person");

                    persons.forEach(person=>{
                        peopleContainer.appendChild(person);
                    });

                }

                item.remove();
                listenPeople();

            }catch(error){
                console.error("刪除失敗:", error);
            }

        }

    });

}


// ======================
// 初始化 drag
// ======================

const persons = document.querySelectorAll(".person");

persons.forEach(person=>{
    enableDrag(person);
});


// ======================
// 初始化 dropzone
// ======================

const dropzones = document.querySelectorAll(".dropzone");

dropzones.forEach(zone=>{
    addDropzoneEvents(zone);
});


// ======================
// 初始化刪除按鈕
// ======================

const deleteButtons = document.querySelectorAll(".schedule_item_delete_button");

deleteButtons.forEach(btn=>{
    enableEventDelete(btn);
});


// ======================
// 新增事件
// ======================

const addEventBtn = document.getElementById("addEventBtn");
const container = document.querySelector(".schedule_container");

addEventBtn.addEventListener("click", async function () {

    if(isLoading) return;

    const name = prompt("請輸入事件名稱");
    if(!name) return;

    try{

        const docRef = await runWithLoading(async ()=>{

            return await addDoc(collection(db, "events"), {
                name: name,
                createdAt: new Date()
            });

        });
        /*
        const item = document.createElement("div");
        item.classList.add("schedule_item");
        item.dataset.id = docRef.id;

        const eventDiv = document.createElement("div");
        eventDiv.classList.add("schedule_item_event");
        eventDiv.textContent = name;

        const peopleDiv = document.createElement("div");
        peopleDiv.classList.add("schedule_item_people", "dropzone");

        const deleteDiv = document.createElement("div");
        deleteDiv.classList.add("schedule_item_delete_button");
        deleteDiv.textContent = "✕";

        addDropzoneEvents(peopleDiv);
        enableEventDelete(deleteDiv);

        item.appendChild(eventDiv);
        item.appendChild(peopleDiv);
        item.appendChild(deleteDiv);

        container.appendChild(item);
        */
        listenPeople();


    }catch(error){
        console.error("新增事件失敗:", error);
    }

});


// ======================
// 讀取事件
// ======================

function listenEvents(){

    const q = query(
        collection(db, "events"),
        orderBy("createdAt")
    );

    onSnapshot(q,(snapshot)=>{

        container.innerHTML = "";

        snapshot.forEach((doc)=>{

            const data = doc.data();

            const item = document.createElement("div");
            item.classList.add("schedule_item");
            item.dataset.id = doc.id;

            const eventDiv = document.createElement("div");
            eventDiv.classList.add("schedule_item_event");
            eventDiv.textContent = data.name;

            const peopleDiv = document.createElement("div");
            peopleDiv.classList.add("schedule_item_people","dropzone");

            const deleteDiv = document.createElement("div");
            deleteDiv.classList.add("schedule_item_delete_button");
            deleteDiv.textContent = "✕";

            addDropzoneEvents(peopleDiv);
            enableEventDelete(deleteDiv);

            item.appendChild(eventDiv);
            item.appendChild(peopleDiv);
            item.appendChild(deleteDiv);

            container.appendChild(item);

        });

    });

}


// ======================
// 新增人員
// ======================

const addPeopleBtn = document.getElementById("addPeopleBtn");
const peopleContainer = document.querySelector(".people_container");

addPeopleBtn.addEventListener("click", async function(){

    if(isLoading) return;

    const name = prompt("請輸入人員名字");
    if(!name) return;

    try{

        const docRef = await runWithLoading(async ()=>{

            const personRef = await addDoc(collection(db, "people"), {
                name: name,
                eventId: "waiting",
                createdAt: new Date()
            });

            return personRef;

        });

        /*
        const person = document.createElement("div");

        person.classList.add("person");
        person.id = docRef.id;
        person.draggable = true;
        person.textContent = name;

        enableDrag(person);

        peopleContainer.appendChild(person);
        */

    }catch(error){
        console.error("新增失敗:", error);
    }

});


// ======================
// 讀取人員
// ======================

function listenPeople(){

    const q = query(
        collection(db,"people"),
        orderBy("createdAt")
    );

    onSnapshot(q,(snapshot)=>{

        document.querySelectorAll(".person").forEach(p=>p.remove());

        snapshot.forEach((doc)=>{

            const data = doc.data();

            const person = document.createElement("div");
            person.classList.add("person");
            person.id = doc.id;
            person.draggable = true;
            person.textContent = data.name;

            enableDrag(person);

            const eventId = data.eventId;

            let container;

            if(eventId === "waiting"){
                container = document.querySelector(".people_container");
            }
            else if(eventId === "rest"){
                container = document.querySelector(".rest_people_container");
            }
            else{
                container = document.querySelector(
                    `.schedule_item[data-id="${eventId}"] .schedule_item_people`
                );
            }

            if(container){
                container.appendChild(person);
            }

        });

    });

}



// ======================
// 初始化
// ======================

function init(){

    listenEvents();
    listenPeople();

}

init();