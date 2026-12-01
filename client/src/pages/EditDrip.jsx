import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  getApiErrorMessages,
  getDrip,
  updateDrip,
} from '../api/drips'
import DripForm from '../components/drip-form/DripForm'

const EditDrip = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [drip, setDrip] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [submitError, setSubmitError] = useState(null)

  const loadDrip = useCallback(async () => {
    if (!id) {
      setDrip(null)
      setError(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const data = await getDrip(id)
      setDrip(data ?? null)
    } catch (err) {
      setDrip(null)
      setError(err)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadDrip()
  }, [loadDrip])

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-5">
        <div className="liquid-glass h-11 animate-pulse rounded-full" />
        <div className="liquid-glass h-40 animate-pulse rounded-[1.5rem]" />
        <div className="liquid-glass h-64 animate-pulse rounded-[1.5rem]" />
      </div>
    )
  }

  if (error || !drip) {
    const status = error?.response?.status
    const isNotFound = status === 404 || (!error && !drip)
    const message = isNotFound
      ? 'Drip not found'
      : getApiErrorMessages(error)[0] || 'Failed to load drip'

    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <div className="liquid-glass rounded-[1.5rem] px-6 py-10">
          <p className="text-base font-semibold text-foreground">{message}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {!isNotFound ? (
              <button
                type="button"
                onClick={loadDrip}
                className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
              >
                Try again
              </button>
            ) : null}
            <Link
              to="/drips"
              className="inline-flex text-sm font-medium text-primary hover:text-primary-hover"
            >
              Back to drips
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const handleSubmit = async (payload) => {
    setSubmitError(null)
    try {
      const updated = await updateDrip(id, payload)
      navigate(updated?.id ? `/drips/${updated.id}` : `/drips/${id}`, {
        replace: true,
      })
    } catch (err) {
      setSubmitError(getApiErrorMessages(err)[0] || 'Failed to save drip')
      throw err
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {submitError ? (
        <div className="mx-auto w-full max-w-2xl rounded-2xl border border-border-danger bg-danger-muted/40 px-4 py-3 text-sm text-danger-700">
          {submitError}
        </div>
      ) : null}
      {drip.status !== 'PENDING' ? (
        <p className="mx-auto w-full max-w-2xl px-1 text-xs text-foreground-muted sm:text-sm">
          Saving resets this drip to <span className="font-semibold">Pending</span>{' '}
          and clears approval.
        </p>
      ) : null}
      <DripForm
        mode="edit"
        initialDrip={drip}
        onSubmit={handleSubmit}
        cancelTo={`/drips/${id}`}
      />
    </div>
  )
}

export default EditDrip
