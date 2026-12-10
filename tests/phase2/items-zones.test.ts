import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { GET as imageGet } from "@/app/api/v1/items/[id]/image/route";
import {
  DELETE as itemDelete,
  GET as itemGet,
  PATCH as itemPatch,
} from "@/app/api/v1/items/[id]/route";
import { GET as itemsGet, POST as itemsPost } from "@/app/api/v1/items/route";
import { GET as zonesGet, POST as zonesPost } from "@/app/api/v1/zones/route";
import { prisma } from "@/lib/db";
import { signAccessToken } from "@/lib/security";
import { saveUploadedImage } from "@/lib/storage";

function makeJsonReq(
  url: string,
  method: string,
  body?: unknown,
  token?: string
): NextRequest {
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Phase 2: StorageService, Zones, Items & Privacy Masking", () => {
  let userAToken = "";
  let userBToken = "";
  let adminToken = "";
  let zoneId = "";

  beforeAll(async () => {
    const userA = await prisma.user.upsert({
      where: { email: "phase2_user_a@campus.edu" },
      update: {},
      create: {
        email: "phase2_user_a@campus.edu",
        fullName: "Phase2 User A",
        passwordHash: "unused",
        role: "user",
      },
    });
    const userB = await prisma.user.upsert({
      where: { email: "phase2_user_b@campus.edu" },
      update: {},
      create: {
        email: "phase2_user_b@campus.edu",
        fullName: "Phase2 User B",
        passwordHash: "unused",
        role: "user",
      },
    });
    const admin = await prisma.user.upsert({
      where: { email: "phase2_admin@findora.ai" },
      update: {},
      create: {
        email: "phase2_admin@findora.ai",
        fullName: "Phase2 Admin",
        passwordHash: "unused",
        role: "admin",
      },
    });

    userAToken = await signAccessToken({
      sub: userA.id,
      email: userA.email,
      role: "user",
    });
    userBToken = await signAccessToken({
      sub: userB.id,
      email: userB.email,
      role: "user",
    });
    adminToken = await signAccessToken({
      sub: admin.id,
      email: admin.email,
      role: "admin",
    });

    const firstZone = await prisma.zone.findFirst();
    if (!firstZone) throw new Error("Seeded zones missing");
    zoneId = firstZone.id;
  });

  it("rejects unsupported MIME types and empty files in StorageService", async () => {
    const badFile = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(saveUploadedImage(badFile)).rejects.toThrow(
      "Only JPEG, PNG, and WebP images are allowed."
    );

    const emptyFile = new File([], "empty.png", { type: "image/png" });
    await expect(saveUploadedImage(emptyFile)).rejects.toThrow(
      "Uploaded image file is empty."
    );
  });

  it("lists zones publicly and restricts zone creation to admins", async () => {
    const listRes = await zonesGet();
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.zones.length).toBeGreaterThanOrEqual(5);

    const nonAdminRes = await zonesPost(
      makeJsonReq(
        "/api/v1/zones",
        "POST",
        {
          name: "Unauthorized Zone",
          buildingCode: "UN-99",
          latitude: 37.4,
          longitude: -122.1,
          deskLocation: "Desk",
        },
        userAToken
      )
    );
    expect(nonAdminRes.status).toBe(403);
  });

  it("creates lost/found items with image upload, enforces found-item masking, and checks ownership on update/delete", async () => {
    // User A uploads a FOUND item with a PNG image via multipart/form-data
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const formData = new FormData();
    formData.append("type", "found");
    formData.append("title", "Silver MacBook Pro 14");
    formData.append(
      "description",
      "Has a blue rocket sticker on the bottom right corner"
    );
    formData.append("category", "electronics");
    formData.append("color", "Silver");
    formData.append("brand", "Apple");
    formData.append("zoneId", zoneId);
    formData.append("occurredAt", new Date().toISOString());
    formData.append(
      "image",
      new File([pngBytes], "laptop.png", { type: "image/png" })
    );

    const createReq = new NextRequest(
      new URL("/api/v1/items", "http://localhost:3000"),
      {
        method: "POST",
        headers: { authorization: `Bearer ${userAToken}` },
        body: formData,
      }
    );
    const createRes = await itemsPost(createReq);
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).item;
    expect(created.hasImage).toBe(true);
    expect(created.isMasked).toBe(false);
    expect(created.imageUrl).toBe(`/api/v1/items/${created.id}/image`);

    // User B (another user) views the found item -> MUST BE MASKED!
    const userBViewRes = await itemGet(
      makeJsonReq(`/api/v1/items/${created.id}`, "GET", undefined, userBToken),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(userBViewRes.status).toBe(200);
    const userBItem = (await userBViewRes.json()).item;
    expect(userBItem.isMasked).toBe(true);
    expect(userBItem.imageUrl).toBeNull();
    expect(userBItem.brand).toBeNull();
    expect(userBItem.description).toContain("masked");

    // User B tries to fetch the raw found-item image -> 403 FORBIDDEN
    const userBImgRes = await imageGet(
      makeJsonReq(
        `/api/v1/items/${created.id}/image`,
        "GET",
        undefined,
        userBToken
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(userBImgRes.status).toBe(403);

    // Admin fetches the raw found-item image -> 200 OK
    const adminImgRes = await imageGet(
      makeJsonReq(
        `/api/v1/items/${created.id}/image`,
        "GET",
        undefined,
        adminToken
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(adminImgRes.status).toBe(200);
    expect(adminImgRes.headers.get("content-type")).toBe("image/png");

    // User B cannot update User A's item -> 403
    const userBPatchRes = await itemPatch(
      makeJsonReq(
        `/api/v1/items/${created.id}`,
        "PATCH",
        { title: "Hacked" },
        userBToken
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(userBPatchRes.status).toBe(403);

    // List items filtered by mine=true for User A
    const listMineRes = await itemsGet(
      makeJsonReq("/api/v1/items?mine=true", "GET", undefined, userAToken)
    );
    expect(listMineRes.status).toBe(200);
    const mineItems = (await listMineRes.json()).items;
    expect(mineItems.some((i: { id: string }) => i.id === created.id)).toBe(true);

    // User A deletes the item -> 200 (also cleans up uploaded file)
    const delRes = await itemDelete(
      makeJsonReq(`/api/v1/items/${created.id}`, "DELETE", undefined, userAToken),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(delRes.status).toBe(200);
  });
});
