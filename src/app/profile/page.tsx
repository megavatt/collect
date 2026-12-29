import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ProfileForm from "@/components/ProfileForm";
import ProfileReadiness from "@/components/ProfileReadiness";
import DeleteAccount from "@/components/DeleteAccount";
import MyCollections from "@/components/collect/MyCollections";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import { getMyCollections } from "@/lib/collect";
import { decryptContact } from "@/lib/crypto";
import { parseDeliveryServices } from "@/lib/delivery";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Личный кабинет — Собирушка",
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isProfileComplete(user)) redirect("/onboarding");

  const [myCollections, tradeCount] = await Promise.all([
    getMyCollections(user.id),
    prisma.userItem.count({ where: { userId: user.id, trade: true } }),
  ]);

  return (
    <div className="container profile-shell">
      <h1 className="h3 mb-4">
        <i className="bi bi-person-circle me-2" />
        Личный кабинет
      </h1>
      <ProfileReadiness
        contact={!!user.contactEnc}
        delivery={
          user.delivery && parseDeliveryServices(user.deliveryServices).length > 0
        }
        collection={myCollections.length > 0}
        trade={tradeCount > 0}
      />
      <ProfileForm
        initial={{
          nickname: user.nickname,
          city: user.city,
          avatar: user.avatar,
          delivery: user.delivery,
          deliveryServices: parseDeliveryServices(user.deliveryServices),
          contact: user.contactEnc
            ? decryptContact(user.contactEnc) ?? ""
            : "",
          publicProfile: user.publicProfile,
          provider: user.provider,
          vkNotify: user.vkNotify,
        }}
      />
      <MyCollections entries={myCollections} />
      <DeleteAccount />
    </div>
  );
}