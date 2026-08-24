/// <reference types="@workadventure/iframe-api-typings" />

import { bootstrapExtra } from "@workadventure/scripting-api-extra";

type DeskClaim = {
    name: string;
    id?: string;
};

type Desk = {
    area: string;
    label: string;
    claimKey: string;
};

const desks: Desk[] = [
    { area: "mesa-aceleradora-01", label: "Aceleradora · Mesa 01", claimKey: "desk-aceleradora-01" },
    { area: "mesa-aceleradora-02", label: "Aceleradora · Mesa 02", claimKey: "desk-aceleradora-02" },
    { area: "mesa-aceleradora-03", label: "Aceleradora · Mesa 03", claimKey: "desk-aceleradora-03" },
    { area: "mesa-juridico-01", label: "Jurídico · Mesa 01", claimKey: "desk-juridico-01" },
    { area: "mesa-juridico-02", label: "Jurídico · Mesa 02", claimKey: "desk-juridico-02" },
    { area: "mesa-juridico-03", label: "Jurídico · Mesa 03", claimKey: "desk-juridico-03" },
    { area: "mesa-audiovisual-01", label: "Audiovisual · Mesa 01", claimKey: "desk-audiovisual-01" },
    { area: "mesa-audiovisual-02", label: "Audiovisual · Mesa 02", claimKey: "desk-audiovisual-02" },
];

let currentPopup: { close: () => void } | undefined;
let currentDesk: Desk | undefined;

function closePopup(): void {
    currentPopup?.close();
    currentPopup = undefined;
    currentDesk = undefined;
}

function asClaim(value: unknown): DeskClaim | undefined {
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

function isOwnedByCurrentPlayer(claim: DeskClaim): boolean {
    return Boolean(WA.player.id && claim.id)
        ? claim.id === WA.player.id
        : claim.name === WA.player.name;
}

async function openDeskPopup(desk: Desk): Promise<void> {
    closePopup();
    currentDesk = desk;

    const claim = asClaim(WA.state.loadVariable(desk.claimKey));
    const owner = claim?.name;
    const message = owner
        ? `${desk.label}\nOcupada por ${owner}.`
        : `${desk.label}\nMesa disponível.`;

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
                    const latestClaim = asClaim(WA.state.loadVariable(desk.claimKey));
                    if (latestClaim) {
                        popup.close();
                        await openDeskPopup(desk);
                        return;
                    }

                    await WA.state.saveVariable(desk.claimKey, {
                        name: WA.player.name,
                        ...(WA.player.id ? { id: WA.player.id } : {}),
                    });
                    popup.close();
                    await openDeskPopup(desk);
                })();
            },
        });
    } else if (isOwnedByCurrentPlayer(claim)) {
        buttons.push({
            label: "Liberar mesa",
            className: "warning",
            callback: (popup) => {
                void (async () => {
                    await WA.state.saveVariable(desk.claimKey, undefined);
                    popup.close();
                    await openDeskPopup(desk);
                })();
            },
        });
    }

    buttons.push({
        label: "Fechar",
        className: "normal",
        callback: (popup) => popup.close(),
    });

    currentPopup = WA.ui.openPopup(desk.area, message, buttons);
}

WA.onInit().then(() => {
    for (const desk of desks) {
        WA.room.area.onEnter(desk.area).subscribe(() => {
            void openDeskPopup(desk);
        });
        WA.room.area.onLeave(desk.area).subscribe(() => {
            if (currentDesk?.area === desk.area) {
                closePopup();
            }
        });
    }

    bootstrapExtra().then(() => {
        console.info("VERAX Office scripting ready");
    }).catch((error) => console.error(error));
}).catch((error) => console.error(error));

export {};
