import { useState } from 'react'
import { EuiInput, EuiButton } from '@ilecy/ensemble-ui/react'
import { useEuiField } from '@ilecy/ensemble-ui/react/forms'

const successValidation = {
  custom: (value: string): boolean | string => value.trim().length > 0 || 'Enter a value.'
}

export default function InputPage() {
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const nameField = useEuiField('eui-input', {
    value: name,
    onChange: setName,
    onTouched: () => setTouched(true),
  })

  return (
    <div className="doc">

      <span className="flex">
        <h4 className="title">Controlled React Forms field</h4>
        <EuiInput
          {...nameField.fieldProps}
          styleValue="width:25vw;"
          nativeAttrs={{ placeholder: 'Enter a name', 'aria-label': 'Name' }}
        />
        <span>Accepted value: {name || '(empty)'} · {touched ? 'Touched' : 'Untouched'}</span>
        <EuiButton onClick={() => void nameField.focus()}>Focus</EuiButton>
        <EuiButton onClick={() => { setName(''); setTouched(false) }}>Reset</EuiButton>
      </span>

      <span className="flex">
        <h4 className="title">Simple Input</h4>

        <EuiInput
          styleValue="width:25vw;"
          nativeAttrs={{ "placeHolder": "simple input" }}
        />
      </span>


      <span className="flex">
        <h4 className="title">Compact Input</h4>

        <EuiInput
          compact
          styleValue="width:25vw;"
          nativeAttrs={{ "placeHolder": "simple input" }}
        />
      </span>

      <span className="flex">
        <h4 className="title">Simple numeric Input</h4>

        <EuiInput
          styleValue="width:25vw;"
          type="number"
          nativeAttrs={{ "placeHolder": "simple input" }}
        />
      </span>

      <span className="flex">
        <h4 className="title">Numeric Input with min max (2,8)</h4>

        <EuiInput
          styleValue="width:25vw;"
          min={2}
          max={8}
          type="number"
          nativeAttrs={{ "placeHolder": "simple input" }}
        />
      </span>

      <span className="flex">
        <h4 className="title">
          Input with validation (maxlength:10)
        </h4>

        <EuiInput
          styleValue="width:25vw;"
          validation={{ maxLength: 10 }}
          type="text"
        />
      </span>

      <span className="flex">
        <h4 className="title">Success message</h4>

        <EuiInput
          styleValue="width:25vw;"
          type="text"
          value="Ready"
          validation={successValidation}
          alert={{
            message: 'There is a success!',
            type: 'success',
          }}
        />
      </span>

      <span className="flex">
        <h4 className="title">Password input</h4>

        <EuiInput
          styleValue="width:25vw;"
          nativeAttrs={{ "placeHolder": "enter password" }}
          type="password"
        />
      </span>

    </div>
  )
}