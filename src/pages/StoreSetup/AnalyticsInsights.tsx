import { formatDate, money } from "./analyticsFormatting";
import type { AnalyticsData } from "./analyticsTypes";

export default function AnalyticsInsights({ data }: { data: AnalyticsData }) {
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
              <span className="analyticsKicker">Basket health</span>
              <h3>Average order value</h3>
            </div>
            <span className="analyticsPeriod">Selected period</span>
          </div>
          <strong className="analyticsInsightValue">
            {money(averageOrderValue)}
          </strong>
          <div className="analyticsInsightMeta">
            <span>{data.summary.orders || 0} paid orders</span>
          </div>
        </div>

        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">Best sellers</span>
              <h3>Top products</h3>
            </div>
            <span className="analyticsPeriod">By sales</span>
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
              Top products will appear after your first sale.
            </p>
          )}
        </div>
      </div>

      <div className="analyticsInsightGrid">
        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">Community support</span>
              <h3>Donations received</h3>
            </div>
            <span className="analyticsPeriod">Store-wide</span>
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
              <span className="analyticsKicker">Checkout preference</span>
              <h3>Payment mix</h3>
            </div>
            <span className="analyticsPeriod">Sales only</span>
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
              Payment preferences will appear after your first sale.
            </p>
          )}
        </div>
      </div>

      <div className="analyticsPanel">
        <div className="analyticsPanelHeading">
          <div>
            <span className="analyticsKicker">Event operations</span>
            <h3>Ticket performance</h3>
          </div>
          <span className="analyticsPeriod">Tickets sold in this period</span>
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
                      {event.title || `Event #${event.productId}`}
                    </strong>
                    <small>
                      {event.eventDate
                        ? formatDate(new Date(event.eventDate))
                        : "Date unavailable"}
                    </small>
                  </div>
                  <div>
                    <strong>{event.sold}</strong>
                    <small>sold</small>
                  </div>
                  <div>
                    <strong>{event.redeemed}</strong>
                    <small>admitted · {admittedRate}%</small>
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
            Ticket performance will appear after tickets are sold.
          </p>
        )}
      </div>
    </>
  );
}
