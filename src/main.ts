/// <reference types="@workadventure/iframe-api-typings" />

import { bootstrapExtra } from "@workadventure/scripting-api-extra";

type SeatClaim = {
    name: string;
    id?: string;
};

type Seat = {
    area: string;
    label: string;
    claimKey: string;
};

const seats: Seat[] = [
    { area: "cadeira-aceleradora-01", label: "Aceleradora · Cadeira 01", claimKey: "chair-aceleradora-01" },
    { area: "cadeira-aceleradora-02", label: "Aceleradora · Cadeira 02", claimKey: "chair-aceleradora-02" },
    { area: "cadeira-aceleradora-03", label: "Aceleradora · Cadeira 03", claimKey: "chair-aceleradora-03" },
    { area: "cadeira-juridico-01", label: "Jurídico · Cadeira 01", claimKey: "chair-juridico-01" },
    { area: "cadeira-juridico-02", label: "Jurídico · Cadeira 02", claimKey: "chair-juridico-02" },
    { area: "cadeira-juridico-03", label: "Jurídico · Cadeira 03", claimKey: "chair-juridico-03" },
    { area: "cadeira-audiovisual-01", label: "Audiovisual · Cadeira 01", claimKey: "chair-audiovisual-01" },
    { area: "cadeira-audiovisual-02", label: "Audiovisual · Cadeira 02", claimKey: "chair-audiovisual-02" },
];

let currentPopup: { close: () => void } | undefined;
let currentSeat: Seat | undefined;
let meetingSpace: Awaited<ReturnType<typeof WA.spaces.joinSpace>> | undefined;

function closePopup(): void {
    currentPopup?.close();
    currentPopup = undefined;
    currentSeat = undefined;
}

function asClaim(value: unknown): SeatClaim | undefined {
    if (typeof value !== "object" || value === null || !("name" in value)) {
        return undefined;
    }

    const claim = value as { name?: unknown; id?: unknown };
    if (typeof claim.name !== "string") {
        return undefined;
    }

    return {
        name: claim.name,
        ...(typeof claim.id === "string" ? { id: claim.id } : {}),
    };
}

function isOwnedByCurrentPlayer(claim: SeatClaim): boolean {
    return Boolean(WA.player.id && claim.id)
        ? claim.id === WA.player.id
        : claim.name === WA.player.name;
}

async function openSeatPopup(seat: Seat): Promise<void> {
    closePopup();
    currentSeat = seat;

    const claim = asClaim(WA.state.loadVariable(seat.claimKey));
    const owner = claim?.name;
    const message = owner
        ? `${seat.label}\nOcupada por ${owner}.`
        : `${seat.label}\nCadeira disponível.`;

    const buttons = [] as Array<{
        label: string;
        className: "normal" | "primary" | "success" | "warning" | "error" | "disabled";
        callback: (popup: { close: () => void }) => void;
    }>;

    if (!claim) {
        buttons.push({
            label: "Reivindicar",
            className: "primary",
            callback: (popup) => {
                void (async () => {
                    const latestClaim = asClaim(WA.state.loadVariable(seat.claimKey));
                    if (latestClaim) {
                        popup.close();
                        await openSeatPopup(seat);
                        return;
                    }

                    await WA.state.saveVariable(seat.claimKey, {
                        name: WA.player.name,
                        ...(WA.player.id ? { id: WA.player.id } : {}),
                    });
                    popup.close();
                    await openSeatPopup(seat);
                })();
            },
        });
    } else if (isOwnedByCurrentPlayer(claim)) {
        buttons.push({
            label: "Liberar mesa",
            className: "warning",
            callback: (popup) => {
                void (async () => {
                    await WA.state.saveVariable(seat.claimKey, undefined);
                    popup.close();
                    await openSeatPopup(seat);
                })();
            },
        });
    }

    buttons.push({
        label: "Fechar",
        className: "normal",
        callback: (popup) => popup.close(),
    });

    currentPopup = WA.ui.openPopup(seat.area, message, buttons);
}

WA.onInit().then(() => {
    for (const seat of seats) {
        WA.room.area.onEnter(seat.area).subscribe(() => {
            void openSeatPopup(seat);
        });
        WA.room.area.onLeave(seat.area).subscribe(() => {
            if (currentSeat?.area === seat.area) {
                closePopup();
            }
        });
    }

    WA.room.area.onEnter("sala-reuniao").subscribe(() => {
        void WA.spaces.joinSpace("verax-sala-reuniao", "everyone", ["microphoneState"])
            .then((space) => {
                meetingSpace = space;
            })
            .catch((error) => console.error("Não foi possível entrar no áudio da sala de reunião", error));
    });
    WA.room.area.onLeave("sala-reuniao").subscribe(() => {
        meetingSpace?.leave();
        meetingSpace = undefined;
    });

    bootstrapExtra().then(() => {
        console.info("VERAX Office scripting ready");
    }).catch((error) => console.error(error));
}).catch((error) => console.error(error));

export {};
