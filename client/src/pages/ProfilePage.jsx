import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Layout from "../components/layout/Layout";
import api from "../services/api";
import Avatar from "../components/common/Avatar";
import SidebarMenu from "../components/common/SidebarMenu";
import OrderItemsList from "../components/orders/OrderItemsList";
import styles from "./ProfilePage.module.css";
import {
  clearAuthSession,
  getAccessToken,
} from "../utils/authStorage";

import {
  formatRuPhonePretty,
  isValidName,
  isValidRuPhone,
  normalizeRuPhoneToE164,
} from "../utils/profileValidation";

function orderStatusLabel(status) {
  switch (status) {
    case "paid":
      return "Оплачен";
    case "reserved":
      return "Зарезервирован";
    case "pending_payment":
      return "Ожидает оплаты";
    case "shipped":
      return "Отправлен";
    case "delivered":
      return "Доставлен";
    case "received":
      return "Получен";
    case "cancelled":
      return "Отменён";
    default:
      return status || "—";
  }
}

const ProfilePage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(true);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    phone: "",
    avatar_url: "",
  });
  const [saving, setSaving] = useState(false);
  const cartItems = useSelector((s) => s.cart.items || []);
  const [activeTab, setActiveTab] = useState("settings");

  const isAdmin = useMemo(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    return user?.role === "admin";
  }, []);

  const logout = () => {
    clearAuthSession();
    navigate("/");
  };

  const profileMenuItems = [
      {
        key: "settings",
        label: "Настройки профиля",
        isActive: activeTab === "settings",
        onClick: () => {
          setActiveTab("settings");
          setIsEditing(true);
          setSuccess("");
          setError("");
        },
      },
      {
        key: "orders",
        label: "Мои заказы",
        isActive: activeTab === "orders",
        onClick: () => {
          setActiveTab("orders");
          setIsEditing(false);
        },
      },
      {
        key: "reviews",
        label: "Мои отзывы",
        isActive: activeTab === "reviews",
        onClick: () => {
          setActiveTab("reviews");
          setIsEditing(false);
        },
      },
      {
        key: "favorites",
        label: "Избранное",
        isActive: activeTab === "favorites",
        onClick: () => {
          setActiveTab("favorites");
          setIsEditing(false);
        },
      },
      ...(isAdmin
        ? [
            {
              key: "admin",
              label: "Админ панель",
              onClick: () => navigate("/admin"),
            },
          ]
        : []),
      {
        key: "logout",
        label: "Выйти",
        variant: "danger",
        onClick: logout,
      },
  ];

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      navigate("/login", {
        replace: true,
        state: { message: "Сессия истекла. Войдите снова." },
      });
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await api.get("/auth/profile");
        setProfile(data);
        setForm({
          first_name: data?.user?.first_name || "",
          last_name: data?.user?.last_name || "",
          phone: data?.user?.phone ? formatRuPhonePretty(data.user.phone) : "+7",
          avatar_url: data?.user?.avatar_url || "",
        });
      } catch (e) {
        if (e?.status === 401 || e?.status === 403) {
          clearAuthSession();
          navigate("/login", {
            replace: true,
            state: { message: "Сессия истекла. Войдите снова." },
          });
          return;
        }
        setError(e.message || "Не удалось загрузить профиль");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [navigate]);

  const reloadProfile = async () => {
    const data = await api.get("/auth/profile");
    setProfile(data);
  };

  const cancelOrder = async (orderId) => {
    if (!window.confirm("Отменить этот заказ?")) return;
    setError("");
    setSuccess("");
    try {
      const r = await api.cancelOwnOrder(orderId);
      await reloadProfile();
      setSuccess(
        r?.refundAmount > 0
          ? `Заказ отменён. Возврат: ${new Intl.NumberFormat("ru-RU").format(Number(r.refundAmount || 0))} ₽`
          : "Заказ отменён",
      );
    } catch (e) {
      setError(e.message || "Не удалось отменить заказ");
    }
  };

  const editOrderFromCart = async (orderId) => {
    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      setError("Корзина пуста. Добавьте товары и повторите.");
      return;
    }
    const payNow = window.confirm(
      "Оплатить добавленные позиции сразу?\nОК — онлайн сейчас, Отмена — при получении.",
    );
    setError("");
    setSuccess("");
    try {
      const payload = {
        paymentMethod: payNow ? "card_online" : "on_delivery",
        items: cartItems.map((i) => ({ id: i.id, quantity: i.quantity })),
      };
      const r = await api.editOwnOrder(orderId, payload);
      await reloadProfile();
      const parts = ["Заказ обновлён"];
      if (Number(r?.extraCharge) > 0) {
        parts.push(
          `к доплате ${new Intl.NumberFormat("ru-RU").format(Number(r.extraCharge))} ₽`,
        );
      }
      if (Number(r?.refundAmount) > 0) {
        parts.push(
          `возврат ${new Intl.NumberFormat("ru-RU").format(Number(r.refundAmount))} ₽`,
        );
      }
      setSuccess(parts.join(", "));
    } catch (e) {
      setError(e.message || "Не удалось изменить заказ");
    }
  };

  const validation = useMemo(() => {
    const first = form.first_name?.trim();
    const last = form.last_name?.trim();
    const phone = form.phone?.trim();

    const firstOk = first ? isValidName(first) : true;
    const lastOk = last ? isValidName(last) : true;
    const phoneOk = phone ? isValidRuPhone(phone) : true;

    return {
      firstOk,
      lastOk,
      phoneOk,
      canSave:
        firstOk &&
        lastOk &&
        phoneOk &&
        !saving &&
        (first?.length || 0) > 0 &&
        (last?.length || 0) > 0,
    };
  }, [form.first_name, form.last_name, form.phone, saving]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const data = await api.put("/auth/profile", {
        first_name: form.first_name?.trim(),
        last_name: form.last_name?.trim(),
        phone: form.phone?.trim()
          ? normalizeRuPhoneToE164(form.phone?.trim())
          : null,
        avatar_url: form.avatar_url || null,
      });

      setSuccess("Профиль обновлён");
      setProfile((prev) => ({ ...prev, user: data.user }));
      setIsEditing(false);

      // обновим кэш пользователя в localStorage (для роли/быстрых проверок)
      const oldUser = JSON.parse(localStorage.getItem("user") || "{}");
      localStorage.setItem("user", JSON.stringify({ ...oldUser, ...data.user }));
    } catch (e2) {
      setError(e2.message || "Не удалось сохранить профиль");
    } finally {
      setSaving(false);
    }
  };

  const cancelEditing = () => {
    setSuccess("");
    setError("");
    setForm({
      first_name: profile?.user?.first_name || "",
      last_name: profile?.user?.last_name || "",
      phone: profile?.user?.phone ? formatRuPhonePretty(profile.user.phone) : "+7",
      avatar_url: profile?.user?.avatar_url || "",
    });
  };

  const handlePhoneKeyDown = (e) => {
    if (!isEditing) return;
    if (e.key !== "Backspace") return;

    const input = e.currentTarget;
    const value = input.value || "";
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;

    // если есть выделение — пусть стандартно удаляет (на onChange всё нормализуем до +7)
    if (start !== end) return;

    // ключевая проблема: удержание backspace "залипает" на скобках/пробелах/дефисах
    // лечим только когда курсор в конце и последний символ не цифра
    if (end !== value.length) return;
    if (/\d$/.test(value)) return;

    e.preventDefault();

    const digits = value.replace(/\D/g, ""); // 7XXXXXXXXXX
    if (!digits || digits.length <= 1) {
      setForm((p) => ({ ...p, phone: "+7" }));
      return;
    }

    const nextDigits = digits.slice(0, -1);
    setForm((p) => ({
      ...p,
      phone: formatRuPhonePretty(`+${nextDigits}`) || "+7",
    }));
  };

  return (
    <Layout>
      <div className={`container ${styles.page}`}>
        <div className={styles.header}>
          <h1 className={styles.title}>Профиль</h1>
        </div>

        {loading && <p>Загрузка…</p>}
        {error && <div className={styles.error}>{error}</div>}
        {success && <div className={styles.success}>{success}</div>}

        {!loading && !error && (
          <>
            <div className={styles.profileLayout}>
              <SidebarMenu title="Навигация" items={profileMenuItems} className={styles.profileSidebar} />

              <section className={styles.content}>
                {activeTab === "settings" && (
                  <div className={styles.card}>
              <div className={styles.profileGrid}>
                <div className={styles.avatarCol}>
                  <Avatar
                    src={
                      (isEditing ? form.avatar_url : "") ||
                      profile?.user?.avatar_url ||
                      ""
                    }
                    seed={profile?.user?.email || String(profile?.user?.id || "")}
                    name={[
                      profile?.user?.first_name,
                      profile?.user?.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    size={120}
                  />

                  {isEditing && (
                    <div className={styles.avatarActions}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          const baseSeed =
                            form.first_name?.trim() ||
                            profile?.user?.email ||
                            String(profile?.user?.id || "user");
                          const seed = `${baseSeed}-${Date.now()}`;
                          const url = `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(
                            seed,
                          )}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,fde68a&radius=50`;
                          setForm((prev) => ({ ...prev, avatar_url: url }));
                        }}
                      >
                        Сгенерировать аватар
                      </button>
                    </div>
                  )}
                </div>

                <form className={styles.form} onSubmit={save}>
                  <div className={styles.formGroup}>
                    <label>Email</label>
                    <input value={profile?.user?.email || ""} disabled />
                  </div>

                  <div className={styles.row2}>
                    <div className={styles.formGroup}>
                      <label>Имя *</label>
                      <input
                        value={form.first_name}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, first_name: e.target.value }))
                        }
                        maxLength={60}
                        placeholder="Иван"
                        autoComplete="given-name"
                        disabled={!isEditing}
                      />
                      {isEditing && !validation.firstOk && (
                        <div className={styles.fieldError}>
                          Только буквы, пробел или дефис
                        </div>
                      )}
                    </div>
                    <div className={styles.formGroup}>
                      <label>Фамилия *</label>
                      <input
                        value={form.last_name}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, last_name: e.target.value }))
                        }
                        maxLength={60}
                        placeholder="Петров"
                        autoComplete="family-name"
                        disabled={!isEditing}
                      />
                      {isEditing && !validation.lastOk && (
                        <div className={styles.fieldError}>
                          Только буквы, пробел или дефис
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Телефон</label>
                    <input
                      value={form.phone}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          phone: (() => {
                            const formatted = formatRuPhonePretty(e.target.value);
                            // защита: префикс +7 всегда должен оставаться
                            return formatted && formatted.startsWith("+7")
                              ? formatted
                              : "+7";
                          })(),
                        }))
                      }
                      onKeyDown={handlePhoneKeyDown}
                      maxLength={18}
                      placeholder="+7 (999) 999-99-99"
                      inputMode="tel"
                      autoComplete="tel"
                      disabled={!isEditing}
                    />
                    {isEditing && (
                      <div className={styles.hint}>
                        Формат: <code>+7 (999) 999-99-99</code>
                      </div>
                    )}
                    {isEditing && !validation.phoneOk && (
                      <div className={styles.fieldError}>
                        Телефон должен быть в формате +7 (999) 999-99-99
                      </div>
                    )}
                  </div>

                  {isAdmin && (
                    <div className={styles.formGroup}>
                      <label>Роль</label>
                      <input value={profile?.user?.role || ""} disabled />
                    </div>
                  )}

                  {isEditing && (
                    <div className={styles.footerActions}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={cancelEditing}
                        disabled={saving}
                      >
                        Отмена
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={!validation.canSave}
                      >
                        {saving ? "Сохранение..." : "Сохранить"}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </div>
                )}

                {activeTab === "orders" && (
                  <div className={styles.ordersCard}>
              <h2 className={styles.ordersTitle}>Мои заказы</h2>
              {Array.isArray(profile?.orders) && profile.orders.length > 0 ? (
                <div className={styles.ordersList}>
                  {profile.orders.map((o) => (
                    <div key={o.id} className={styles.orderItem}>
                      <div className={styles.orderRow}>
                        <div>
                          <span className={styles.orderMeta}>Заказ </span>
                          <span className={styles.orderNumber}>
                            {o.order_number}
                          </span>
                        </div>
                        <div className={styles.orderStatus}>
                          {orderStatusLabel(o.status)}
                        </div>
                      </div>
                      <div className={styles.orderRow}>
                        <div className={styles.orderMeta}>
                          Сумма:{" "}
                          <strong>
                            {new Intl.NumberFormat("ru-RU").format(
                              Number(o.total_amount || 0),
                            )}{" "}
                            ₽
                          </strong>
                        </div>
                        <div className={styles.orderMeta}>
                          {o.created_at
                            ? new Date(o.created_at).toLocaleString("ru-RU")
                            : ""}
                        </div>
                      </div>
                      <div className={styles.orderMeta}>
                        Оплата: {o.payment_method === "on_delivery" ? "При получении" : "Онлайн"}
                      </div>
                      <OrderItemsList items={o.items || []} />
                      {!["cancelled", "received", "delivered", "shipped"].includes(
                        String(o.status || ""),
                      ) && (
                        <div className={styles.orderRow}>
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => editOrderFromCart(o.id)}
                          >
                            Редактировать из корзины
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => cancelOrder(o.id)}
                          >
                            Отменить заказ
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyOrders}>У вас пока нет заказов.</div>
              )}
            </div>
                )}

                {activeTab === "reviews" && (
                  <div className={styles.card}>
                    <h2 className={styles.ordersTitle}>Мои отзывы</h2>
                    {Array.isArray(profile?.reviews) && profile.reviews.length > 0 ? (
                      <div className={styles.ordersList}>
                        {profile.reviews.map((r) => (
                          <div key={r.id} className={styles.orderItem}>
                            <div className={styles.orderRow}>
                              <div>
                                <span className={styles.orderMeta}>Товар: </span>
                                <strong>{r.product_name || `#${r.product_id}`}</strong>
                              </div>
                              <div className={styles.orderStatus}>★ {Number(r.rating || 0).toFixed(1)}</div>
                            </div>
                            <div className={styles.orderMeta}>
                              {r.created_at ? new Date(r.created_at).toLocaleString("ru-RU") : ""}
                            </div>
                            <div>{r.comment || "—"}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={styles.emptyOrders}>У вас пока нет отзывов.</div>
                    )}
                  </div>
                )}

                {activeTab === "favorites" && (
                  <div className={styles.card}>
                    <h2 className={styles.ordersTitle}>Избранное</h2>
                    <div className={styles.emptyOrders}>Раздел пока пуст.</div>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
};

export default ProfilePage;

