const STEPS = [
  { status: 'Pending', who: 'You', text: 'Create the order with the pickup and drop-off addresses. You can still cancel it.' },
  { status: 'Picked up', who: 'Courier', text: 'A courier collects the parcel and the delivery fee from you.' },
  { status: 'In transit', who: 'Courier', text: 'The courier calls your customer and sets a time to drop it off.' },
  { status: 'Delivered', who: 'Customer', text: 'Your customer has the parcel. The order is complete.' },
]

export default function ParcelJourney() {
  return (
    <ol className="journey" aria-label="Order statuses">
      {STEPS.map((step) => (
        <li key={step.status} className="journey-step">
          <span className="journey-dot" aria-hidden="true" />
          <div className="journey-body">
            <div className="journey-head">
              <span className="journey-status">{step.status}</span>
              <span className="journey-who">{step.who}</span>
            </div>
            <p>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
