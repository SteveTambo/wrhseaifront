import { formatDate, money } from "./analyticsFormatting";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { AnalyticsData } from "./analyticsTypes";

function AnalyticsEventPerformance({
  events,
}: {
  events: NonNullable<AnalyticsData["events"]>;
}) {
  const { t } = useTranslation();
  return (
    <div className="analyticsPanel">
      <div className="analyticsPanelHeading">
        <div>
          <span className="analyticsKicker">
            {t("merchant.analyticsInsights.eventOperations")}
          </span>
          <h3>{t("merchant.analyticsInsights.ticketPerformance")}</h3>
        </div>
        <span className="analyticsPeriod">
          {t("merchant.analyticsInsights.ticketsSoldInThisPeriod")}
        </span>
      </div>
      {events.length ? (
        <div className="analyticsCompactList">
          {events.map((event) => {
            const admittedRate = event.sold
              ? Math.round((event.redeemed / event.sold) * 100)
              : 0;
            return (
              <div key={event.productId} className="analyticsEventRow">
                <div>
                  <strong>
                    {event.title ||
                      i18n.t("merchantMsg.eventNumber", {
                        id: event.productId,
                      })}
                  </strong>
                  <small>
                    {event.eventDate
                      ? formatDate(new Date(event.eventDate))
                      : t("merchant.analyticsInsights.dateUnavailable")}
                  </small>
                </div>
                <div>
                  <strong>{event.sold}</strong>
                  <small>sold</small>
                </div>
                <div>
                  <strong>{event.redeemed}</strong>
                  <small>
                    {t("merchant.analyticsInsights.admitted")} {admittedRate}%
                  </small>
                </div>
                <div>
                  <strong>{event.valid}</strong>
                  <small>valid</small>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="analyticsEmpty">
          {t("merchant.analyticsInsights.ticketPerformanceWillAppearAfter")}
        </p>
      )}
    </div>
  );
}

export default function AnalyticsInsights({ data }: { data: AnalyticsData }) {
  const { t } = useTranslation();
  const averageOrderValue = data.summary.orders
    ? Number(data.summary.sales || 0) / Number(data.summary.orders)
    : 0;
  const products = data.products || [];
  const payments = data.payments || [];
  const events = data.events || [];

  return (
    <>
      <div className="analyticsInsightGrid">
        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">
                {t("merchant.analyticsInsights.basketHealth")}
              </span>
              <h3>{t("merchant.analyticsInsights.averageOrderValue")}</h3>
            </div>
            <span className="analyticsPeriod">
              {t("merchant.analyticsInsights.selectedPeriod")}
            </span>
          </div>
          <strong className="analyticsInsightValue">
            {money(averageOrderValue)}
          </strong>
          <div className="analyticsInsightMeta">
            <span>
              {data.summary.orders || 0}{" "}
              {t("merchant.analyticsInsights.paidOrders")}
            </span>
          </div>
        </div>

        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">
                {t("merchant.analyticsInsights.bestSellers")}
              </span>
              <h3>{t("merchant.analyticsInsights.topProducts")}</h3>
            </div>
            <span className="analyticsPeriod">
              {t("merchant.analyticsInsights.bySales")}
            </span>
          </div>
          {products.length ? (
            <div className="analyticsCompactList">
              {products.map((product) => (
                <div
                  key={product.productId || product.title}
                  className="analyticsCompactRow"
                >
                  <span>{product.title}</span>
                  <strong>{money(product.sales)}</strong>
                  <small>{Math.round(product.units)} units</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="analyticsEmpty">
              {t("merchant.analyticsInsights.topProductsWillAppearAfter")}
            </p>
          )}
        </div>
      </div>

      <div className="analyticsInsightGrid">
        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">
                {t("merchant.analyticsInsights.communitySupport")}
              </span>
              <h3>{t("merchant.analyticsInsights.donationsReceived")}</h3>
            </div>
            <span className="analyticsPeriod">
              {t("merchant.analyticsInsights.storeWide")}
            </span>
          </div>
          <strong className="analyticsInsightValue">
            {money(data.donations?.amount)}
          </strong>
          <div className="analyticsInsightMeta">
            <span>{data.donations?.count || 0} donations</span>
            <span>{money(data.donations?.average)} average</span>
          </div>
        </div>

        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">
                {t("merchant.analyticsInsights.checkoutPreference")}
              </span>
              <h3>{t("merchant.analyticsInsights.paymentMix")}</h3>
            </div>
            <span className="analyticsPeriod">
              {t("merchant.analyticsInsights.salesOnly")}
            </span>
          </div>
          {payments.length ? (
            <div className="analyticsCompactList">
              {payments.map((payment) => (
                <div key={payment.method} className="analyticsCompactRow">
                  <span>{payment.method}</span>
                  <strong>{money(payment.sales)}</strong>
                  <small>{payment.orders} orders</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="analyticsEmpty">
              {t(
                "merchant.analyticsInsights.paymentPreferencesWillAppearAfter",
              )}
            </p>
          )}
        </div>
      </div>

      <AnalyticsEventPerformance events={events} />
    </>
  );
}
