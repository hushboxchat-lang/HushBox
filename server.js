const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const waitingUsers = [];
let onlineUsers = 0;

app.use(express.static(__dirname));

io.on("connection", (socket) => {
    onlineUsers++;

io.emit("online-count", onlineUsers);
    console.log("User Connected:", socket.id);

    socket.interests = [];
    socket.partner = null;

    socket.on("interests", (interests) => {
        socket.interests = interests
            .toLowerCase()
            .split(",")
            .map(item => item.trim())
            .filter(item => item.length > 0);

        findMatch(socket);
    });

    socket.on("message", (message) => {
        if (socket.partner) {
            socket.partner.emit("message", message);
        }
    });
socket.on("typing", () => {
    if (socket.partner) {
        socket.partner.emit("typing");
    }
});
    socket.on("next", () => {
        leavePartner(socket, true);
        findMatch(socket);
    });
    socket.on("disconnect-chat", () => {
    leavePartner(socket, false);
});

    socket.on("disconnect", () => {
        onlineUsers--;

io.emit("online-count", onlineUsers);
        console.log("User Disconnected:", socket.id);

        leavePartner(socket, false);

        const index = waitingUsers.indexOf(socket);

        if (index > -1) {
            waitingUsers.splice(index, 1);
        }
    });
});

function findMatch(socket) {

    if (socket.partner) {
        return;
    }

    for (let i = 0; i < waitingUsers.length; i++) {

        const candidate = waitingUsers[i];

        if (candidate === socket) {
            continue;
        }

        const commonInterests = candidate.interests.filter(
            interest => socket.interests.includes(interest)
        );

        if (commonInterests.length > 0) {

            waitingUsers.splice(i, 1);

            socket.partner = candidate;
            candidate.partner = socket;

            console.log(
                "Interest Match Created:",
                commonInterests.join(", ")
            );

            socket.emit("matched", commonInterests);
            candidate.emit("matched", commonInterests);

            return;
        }
    }

    if (!waitingUsers.includes(socket)) {
        waitingUsers.push(socket);
    }
}

function leavePartner(socket, requeuePartner) {

    if (!socket.partner) {
        return;
    }

    const partner = socket.partner;

    socket.partner = null;
    partner.partner = null;

    partner.emit("partner-left");

    if (requeuePartner) {
        if (!waitingUsers.includes(partner)) {
            waitingUsers.push(partner);
        }
    }
}

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`HushBox running on port ${PORT}`);
});