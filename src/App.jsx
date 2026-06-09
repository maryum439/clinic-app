import { useState, useEffect } from 'react'
import { supabase } from './supabase'

const scanDurations = {
  'X-Ray': 10,
  'Ultrasound': 10,
  'MRI': 30,
  'CT Scan': 20,
}

function isEmpty(status) {
  if (!status) return true
  const s = status.toLowerCase().trim()
  return s === 'empty' || s === ''
}

function App() {
  const [slots, setSlots] = useState([])
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [cancelSlot, setCancelSlot] = useState(null)
  const [form, setForm] = useState({ patient: "", type: "", duration: "", money_taken: "" })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchAppointments()
  }, [])

  async function fetchAppointments() {
    setLoading(true)
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .order('time', { ascending: true })

    if (error) {
      console.error(error)
    } else {
      setSlots(data)
    }
    setLoading(false)
  }

  function handleBook(slot) {
    setSelectedSlot(slot)
    setForm({ patient: "", type: "", duration: "", money_taken: "" })
  }

  function handleScanChange(type) {
    setForm({ ...form, type, duration: scanDurations[type] || "" })
  }

  async function handleConfirm() {
    if (!form.patient || !form.type || !form.duration || form.money_taken === "") {
      alert('Please fill out all fields, including money taken.')
      return
    }

    setSubmitting(true)
    const slotDuration = 10
    const slotsNeeded = Math.ceil(Number(form.duration) / slotDuration)

    const currentIndex = slots.findIndex(slot => slot.id === selectedSlot.id)
    const neededSlots = slots.slice(currentIndex, currentIndex + slotsNeeded)

    const canBook =
      neededSlots.length === slotsNeeded &&
      neededSlots.every(slot => isEmpty(slot.status))

    if (!canBook) {
      alert('Not enough consecutive empty slots available for this scan duration')
      setSubmitting(false)
      return
    }

    const bookingGroupId = Date.now().toString()
    const masterSlotId = selectedSlot.id
    const occupiedIds = neededSlots.slice(1).map(slot => slot.id)

    try {
      // 1. Update the buffer/occupied slots if any exist
      if (occupiedIds.length > 0) {
        const { error: occupiedError } = await supabase
          .from('appointments')
          .update({ 
            status: 'occupied', 
            booking_group_id: bookingGroupId,
            patient: form.patient,
            type: form.type
          })
          .in('id', occupiedIds)

        if (occupiedError) throw occupiedError
      }

      // 2. Update the master booking slot with money_taken data
      const { error: bookingError } = await supabase
        .from('appointments')
        .update({
          patient: form.patient,
          type: form.type,
          duration: Number(form.duration),
          money_taken: Number(form.money_taken),
          status: 'booked',
          booking_group_id: bookingGroupId
        })
        .eq('id', masterSlotId)

      if (bookingError) throw bookingError

      setSelectedSlot(null)
      await fetchAppointments()
    } catch (err) {
      console.error('Booking transaction failed:', err)
      alert('Failed to complete booking. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel() {
    setSubmitting(true)
    const { error } = await supabase
      .from('appointments')
      .update({
        patient: '',
        type: '',
        duration: null,
        money_taken: null,
        status: 'empty',
        booking_group_id: null
      })
      .eq('booking_group_id', cancelSlot.booking_group_id)

    if (error) {
      console.error(error)
      alert('Could not cancel appointment.')
    } else {
      setCancelSlot(null)
      await fetchAppointments()
    }
    setSubmitting(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-500 font-medium">Loading appointments...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">

        <h1 className="text-2xl sm:text-3xl font-bold text-blue-600">Clinic Appointment Manager</h1>
        <p className="text-gray-500 mt-1">Today's Schedule</p>

        {slots.length === 0 ? (
          <p className="mt-6 text-gray-400">No slots found. Add some in your Supabase table.</p>
        ) : (
          <div className="mt-6 flex flex-col gap-3">
            {slots.map((apt) => (
              <div
                key={apt.id}
                className={`flex items-center justify-between p-4 rounded-xl shadow-sm transition-all ${
                  apt.status === 'booked'
                    ? 'bg-white'
                    : apt.status === 'occupied'
                    ? 'bg-yellow-50 border border-yellow-200'
                    : 'bg-green-50 border border-green-200'
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="text-gray-400 font-mono w-16 sm:w-24 text-sm sm:text-base">{apt.time}</span>
                  {apt.status === 'booked' && (
                    <div>
                      <p className="font-semibold text-gray-800">{apt.patient}</p>
                      <p className="text-sm text-gray-400">
                        {apt.type} · {apt.duration} mins · <span className="font-semibold text-green-600">Rs. {apt.money_taken?.toLocaleString()} Paid</span>
                      </p>
                    </div>
                  )}
                  {apt.status === 'occupied' && (
                    <p className="text-yellow-600 text-xs sm:text-sm font-medium">
                      Reserved for {apt.patient || 'previous scan'} ({apt.type})
                    </p>
                  )}
                  {isEmpty(apt.status) && (
                    <p className="text-green-600 font-medium text-sm sm:text-base">Empty Slot</p>
                  )}
                </div>

                <div className="flex gap-2">
                  {isEmpty(apt.status) && (
                    <button
                      onClick={() => handleBook(apt)}
                      disabled={submitting}
                      className="bg-blue-500 text-white px-3 sm:px-4 py-1.5 rounded-lg text-sm hover:bg-blue-600 disabled:opacity-50"
                    >
                      Book
                    </button>
                  )}
                  {apt.status === 'booked' && (
                    <button
                      onClick={() => setCancelSlot(apt)}
                      disabled={submitting}
                      className="bg-red-100 text-red-500 px-3 sm:px-4 py-1.5 rounded-lg text-sm hover:bg-red-200 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Booking Form Modal */}
        {selectedSlot !== null && (
          <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-4">
                Book {selectedSlot.time}
              </h2>

              <input
                className="w-full border rounded-lg p-2 mb-3 outline-none focus:ring-2 focus:ring-blue-300"
                placeholder="Patient Name"
                value={form.patient}
                onChange={(e) => setForm({ ...form, patient: e.target.value })}
                disabled={submitting}
              />

              <select
                className="w-full border rounded-lg p-2 mb-3 outline-none focus:ring-2 focus:ring-blue-300"
                value={form.type}
                onChange={(e) => handleScanChange(e.target.value)}
                disabled={submitting}
              >
                <option value="">Select Scan Type</option>
                <option value="X-Ray">X-Ray</option>
                <option value="MRI">MRI</option>
                <option value="CT Scan">CT Scan</option>
                <option value="Ultrasound">Ultrasound</option>
              </select>

              <div className="flex items-center gap-2 mb-3">
                <input
                  className="w-full border rounded-lg p-2 outline-none focus:ring-2 focus:ring-blue-300"
                  placeholder="Duration (mins)"
                  type="number"
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  disabled={submitting}
                />
                <span className="text-gray-400 text-sm whitespace-nowrap">mins</span>
              </div>

              {/* Money Taken Input (PKR Configured) */}
              <div className="flex items-center gap-2 mb-1">
                <div className="relative w-full">
                  <span className="absolute left-3 top-2.5 text-gray-400 font-medium text-sm">Rs.</span>
                  <input
                    className="w-full border rounded-lg pl-10 pr-2 py-2 outline-none focus:ring-2 focus:ring-blue-300"
                    placeholder="Money Taken"
                    type="number"
                    min="0"
                    value={form.money_taken}
                    onChange={(e) => setForm({ ...form, money_taken: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <span className="text-gray-400 text-sm whitespace-nowrap">PKR</span>
              </div>
              <p className="text-xs text-gray-400 mb-4">Enter total payment collected in Pakistani Rupees</p>

              <div className="flex gap-3">
                <button
                  onClick={handleConfirm}
                  disabled={submitting}
                  className="flex-1 bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600 disabled:bg-blue-300"
                >
                  {submitting ? 'Booking...' : 'Confirm'}
                </button>
                <button
                  onClick={() => setSelectedSlot(null)}
                  disabled={submitting}
                  className="flex-1 bg-gray-100 text-gray-600 py-2 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cancel Confirmation Modal */}
        {cancelSlot !== null && (
          <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">Cancel Appointment?</h2>
              <p className="text-gray-500 mb-6">
                This will remove <span className="font-semibold text-gray-700">{cancelSlot.patient}</span>'s
                booking at <span className="font-semibold text-gray-700">{cancelSlot.time}</span> and free up the block.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={handleCancel}
                  disabled={submitting}
                  className="flex-1 bg-red-500 text-white py-2 rounded-lg hover:bg-red-600 disabled:bg-red-300"
                >
                  {submitting ? 'Cancelling...' : 'Yes, Cancel'}
                </button>
                <button
                  onClick={() => setCancelSlot(null)}
                  disabled={submitting}
                  className="flex-1 bg-gray-100 text-gray-600 py-2 rounded-lg hover:bg-gray-200"
                >
                  Go Back
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

export default App