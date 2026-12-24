import { DocumentText, Key } from "@medusajs/icons"
import { Button, Input, Text, toast } from "@medusajs/ui"
import { FormEvent, useEffect, useState } from "react"

import { KEY_NAME_MAX } from "../../../lib/store-data/limits"
import { useT } from "../../i18n/use-t"
import { backendUrl } from "../../lib/client"
import { errorMessage } from "../../lib/compact"
import { copyText } from "../../lib/copy-text"
import { useCreateDataKey } from "../../lib/store-data"
import { Field } from "../common/field"
import { Sheet } from "../common/sheet"
import { Toggle } from "../common/toggle"

const FORM = "y2k-new-key"

/**
 * Makes a key for the data API and shows it, once: only its hash is kept.
 * What gets pasted to an agent is a message with everything it needs.
 */
export const NewKeySheet = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) => {
  const words = useT().storeData.access.create
  const { mutate, reset, data: made, isPending } = useCreateDataKey()
  const [name, setName] = useState("")
  const [customers, setCustomers] = useState(true)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setName("")
      setCustomers(true)
      setMissing(false)
      reset()
    }
  }, [isOpen, reset])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setMissing(true)
      return
    }
    mutate(
      { name: name.trim(), customers },
      { onError: (error) => toast.error(errorMessage(error, words.failed)) }
    )
  }

  const copy = async (text: string) => {
    if (await copyText(text)) {
      toast.success(words.copied)
    } else {
      toast.error(words.copyFailed)
    }
  }

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={made ? words.doneTitle : words.title}
      footer={
        <>
          <span />
          {made ? (
            <Button size="small" onClick={onClose}>
              {words.done}
            </Button>
          ) : (
            <Button
              size="small"
              type="submit"
              form={FORM}
              isLoading={isPending}
              disabled={isPending}
            >
              {words.submit}
            </Button>
          )}
        </>
      }
    >
      {made ? (
        <div className="flex flex-col gap-4 px-4 py-4 md:px-6" data-y2k-new-key>
          <div className="flex flex-col gap-1">
            <Text size="small" leading="compact" weight="plus">
              {words.once}
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {words.care}
            </Text>
          </div>
          <code className="bg-ui-bg-field shadow-borders-base text-ui-fg-base select-all break-all rounded-lg px-3 py-2.5 font-mono text-[13px] leading-5">
            {made.key}
          </code>
          <div className="flex flex-wrap gap-2">
            <Button
              size="small"
              onClick={() => copy(words.instructions(backendUrl("/data"), made.key))}
            >
              <DocumentText />
              {words.copyInstructions}
            </Button>
            <Button size="small" variant="secondary" onClick={() => copy(made.key)}>
              <Key />
              {words.copyKey}
            </Button>
          </div>
        </div>
      ) : (
        <form
          id={FORM}
          onSubmit={submit}
          className="flex flex-col gap-6 px-4 py-4 md:px-6"
          noValidate
        >
          <Field
            id="y2k-key-name"
            label={words.name}
            error={missing ? words.nameMissing : undefined}
          >
            <Input
              id="y2k-key-name"
              value={name}
              maxLength={KEY_NAME_MAX}
              autoComplete="off"
              placeholder={words.nameExample}
              aria-invalid={missing}
              onChange={({ target }) => {
                setName(target.value)
                setMissing(false)
              }}
            />
          </Field>
          <Toggle
            id="y2k-key-customers"
            label={words.customers}
            description={words.customersHint}
            checked={customers}
            onChange={setCustomers}
          />
        </form>
      )}
    </Sheet>
  )
}
