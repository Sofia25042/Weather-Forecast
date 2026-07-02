import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, onAuthStateChanged, updateProfile as updateAuthProfile } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyDaHOLcGIDHRJwfqlSMphD7K-fQPeT4pUA",
    authDomain: "weather-app-66a92.firebaseapp.com",
    projectId: "weather-app-66a92",
    storageBucket: "weather-app-66a92.firebasestorage.app",
    messagingSenderId: "759878830203",
    appId: "1:759878830203:web:489e72d80a9b7150eebade",
    measurementId: "G-YHERXHXN1D"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const elements = {
    form: document.getElementById("profileForm"),
    reloadProfileButton: document.getElementById("reloadProfileButton"),
    resetButton: document.getElementById("resetButton"),
    fullname: document.getElementById("fullname"),
    email: document.getElementById("email"),
    phone: document.getElementById("phone"),
    birthday: document.getElementById("birthday"),
    gender: document.getElementById("gender"),
    location: document.getElementById("location"),
    bio: document.getElementById("bio"),
    avatarInitial: document.getElementById("avatarInitial"),
    profileDisplayName: document.getElementById("profileDisplayName"),
    profileDisplayEmail: document.getElementById("profileDisplayEmail"),
    profileUid: document.getElementById("profileUid"),
    lastUpdated: document.getElementById("lastUpdated"),
    profileStatus: document.getElementById("profileStatus"),
    statusMessage: document.getElementById("statusMessage")
};

let currentUser = null;
let lastLoadedProfile = null;

bindEvents();
initializeProfile();

function bindEvents() {
    elements.reloadProfileButton.addEventListener("click", async () => {
        if (!currentUser) {
            setStatus("Bạn chưa đăng nhập. Hãy quay lại trang đăng nhập.", "error");
            return;
        }

        await loadProfile(currentUser, true);
    });

    elements.resetButton.addEventListener("click", () => {
        if (lastLoadedProfile) {
            applyProfileToForm(lastLoadedProfile);
            setStatus("Đã khôi phục dữ liệu gần nhất đã tải.", "success");
        }
    });

    elements.form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!currentUser) {
            setStatus("Bạn chưa đăng nhập nên không thể lưu hồ sơ.", "error");
            return;
        }

        const profileData = collectFormData();
        if (!profileData.fullname || profileData.fullname.trim().length < 2) {
            setStatus("Họ và tên phải có ít nhất 2 ký tự.", "error");
            return;
        }

        try {
            setStatus("Đang lưu hồ sơ lên Firebase...", "success");

            const userRef = doc(db, "users", currentUser.uid);
            await setDoc(
                userRef,
                {
                    uid: currentUser.uid,
                    email: currentUser.email || profileData.email,
                    fullname: profileData.fullname.trim(),
                    phone: profileData.phone.trim(),
                    birthday: profileData.birthday || "",
                    gender: profileData.gender || "other",
                    location: profileData.location.trim(),
                    bio: profileData.bio.trim(),
                    updatedAt: serverTimestamp()
                },
                { merge: true }
            );

            if ((currentUser.displayName || "") !== profileData.fullname.trim()) {
                await updateAuthProfile(currentUser, {
                    displayName: profileData.fullname.trim()
                }).catch(() => {});
            }

            localStorage.setItem("userName", profileData.fullname.trim());
            localStorage.setItem(
                "userProfile",
                JSON.stringify({
                    fullname: profileData.fullname.trim(),
                    email: currentUser.email || profileData.email,
                    phone: profileData.phone.trim(),
                    birthday: profileData.birthday || "",
                    gender: profileData.gender || "other",
                    location: profileData.location.trim(),
                    bio: profileData.bio.trim()
                })
            );

            elements.profileDisplayName.textContent = profileData.fullname.trim();
            elements.avatarInitial.textContent = getInitial(profileData.fullname);
            elements.profileStatus.textContent = "Đã lưu";
            elements.lastUpdated.textContent = "Vừa xong";
            lastLoadedProfile = {
                ...profileData,
                email: currentUser.email || profileData.email
            };

            setStatus("Đã cập nhật hồ sơ vào Firebase thành công.", "success");
        } catch (error) {
            console.error("Profile save error:", error);
            setStatus(getReadableFirebaseError(error), "error");
        }
    });
}

function initializeProfile() {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            setStatus("Bạn chưa đăng nhập. Đang chuyển về trang đăng nhập...", "error");
            setTimeout(() => {
                window.location.href = "signin.html";
            }, 1200);
            return;
        }

        currentUser = user;
        elements.profileUid.textContent = user.uid;
        elements.profileDisplayEmail.textContent = user.email || "Chưa có email";
        elements.email.value = user.email || "";
        await loadProfile(user);
    });
}

async function loadProfile(user, forceReload = false) {
    try {
        setStatus(forceReload ? "Đang tải lại hồ sơ từ Firebase..." : "Đang tải hồ sơ...", "success");

        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);

        let profileData;
        if (snapshot.exists()) {
            const stored = snapshot.data();
            profileData = {
                fullname: stored.fullname || user.displayName || "",
                email: stored.email || user.email || "",
                phone: stored.phone || "",
                birthday: stored.birthday || "",
                gender: stored.gender || "other",
                location: stored.location || "",
                bio: stored.bio || "",
                updatedAt: stored.updatedAt || null
            };
        } else {
            profileData = {
                fullname: user.displayName || localStorage.getItem("userName") || "",
                email: user.email || localStorage.getItem("userEmail") || "",
                phone: "",
                birthday: "",
                gender: "other",
                location: "",
                bio: "",
                updatedAt: null
            };
        }

        lastLoadedProfile = profileData;
        applyProfileToForm(profileData);
        elements.profileDisplayName.textContent = profileData.fullname || "Người dùng Weather";
        elements.profileDisplayEmail.textContent = profileData.email || "Chưa có email";
        elements.avatarInitial.textContent = getInitial(profileData.fullname || profileData.email || "U");
        elements.profileStatus.textContent = snapshot.exists() ? "Đã đồng bộ" : "Hồ sơ mới";
        elements.lastUpdated.textContent = formatTimestamp(profileData.updatedAt);

        localStorage.setItem(
            "userProfile",
            JSON.stringify({
                fullname: profileData.fullname,
                email: profileData.email,
                phone: profileData.phone,
                birthday: profileData.birthday,
                gender: profileData.gender,
                location: profileData.location,
                bio: profileData.bio
            })
        );

        setStatus("Đã tải hồ sơ người dùng từ Firebase.", "success");
    } catch (error) {
        console.error("Profile load error:", error);
        setStatus(getReadableFirebaseError(error), "error");
    }
}

function collectFormData() {
    return {
        fullname: elements.fullname.value,
        email: elements.email.value,
        phone: elements.phone.value,
        birthday: elements.birthday.value,
        gender: elements.gender.value,
        location: elements.location.value,
        bio: elements.bio.value
    };
}

function applyProfileToForm(profile) {
    elements.fullname.value = profile.fullname || "";
    elements.email.value = profile.email || "";
    elements.phone.value = profile.phone || "";
    elements.birthday.value = profile.birthday || "";
    elements.gender.value = profile.gender || "other";
    elements.location.value = profile.location || "";
    elements.bio.value = profile.bio || "";
}

function getInitial(value) {
    return (value || "U").trim().charAt(0).toUpperCase();
}

function formatTimestamp(value) {
    if (!value) {
        return "Chưa cập nhật";
    }

    if (typeof value.toDate === "function") {
        return new Intl.DateTimeFormat("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit"
        }).format(value.toDate());
    }

    return "Chưa cập nhật";
}

function getReadableFirebaseError(error) {
    const code = error?.code || "";
    if (code.includes("permission-denied")) {
        return "Firebase đang từ chối quyền đọc/ghi hồ sơ. Hãy kiểm tra Firestore Rules.";
    }
    if (code.includes("unavailable")) {
        return "Không kết nối được Firebase lúc này. Vui lòng thử lại.";
    }
    return "Có lỗi khi đồng bộ hồ sơ với Firebase. Vui lòng thử lại.";
}

function setStatus(message, type = "") {
    elements.statusMessage.textContent = message;
    elements.statusMessage.classList.remove("is-error", "is-success");
    if (type === "error") {
        elements.statusMessage.classList.add("is-error");
    } else if (type === "success") {
        elements.statusMessage.classList.add("is-success");
    }
}
