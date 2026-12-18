import { Component } from "@angular/core";
import { EuiInput } from "@ilecy/ensemble-ui/angular";


@Component({
  selector: 'app-root',
  styleUrl: './app.scss',
  imports: [EuiInput],
  standalone: true,
  template: `
    <div class="doc">
      <span class="flex">
        <h4 class="title">Simple Input</h4>
        <eui-input styleValue="width:25vw;" placeHolder="simple input"/>
      </span>
      <span class="flex">
        <h4 class="title">Compact Input</h4>
        <eui-input [compact]="true" styleValue="width:25vw;" placeHolder="simple input"/>
      </span>
      <span class="flex">
        <h4 class="title">Simple numeric Input</h4>
        <eui-input styleValue="width:25vw;" type="number" placeHolder="simple input"/>
      </span>
      <span class="flex">
        <h4 class="title">Numeric Input with min max (2,8)</h4>
        <eui-input styleValue="width:25vw;" [min]="2" [max]="8" type="number" placeHolder="simple input"/>
      </span>
      <span class="flex">
        <h4 class="title">Input with validation (maxlength:10)</h4>
        <eui-input styleValue="width:25vw;" [validation]={maxLength:10} type="text"/>
      </span>
      <span class="flex">
        <h4 class="title">Success message</h4>
        <eui-input styleValue="width:25vw;" type="text" value="Ready" [validation]="successValidation" [alert]="{ message: 'There is a success!', type: 'success' }"/>
      </span>
      <span class="flex">
        <h4 class="title">Password input</h4>
        <eui-input styleValue="width:25vw;" placeHolder="enter password" type="password"/>
      </span>
    </div>
    `
})
export class InputComponent {
  readonly successValidation = {
    custom: (value: string): boolean | string => value.trim().length > 0 || 'Enter a value.'
  };
}
